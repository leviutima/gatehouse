import atexit
import json
import os
import select
import subprocess
import threading
import time

from server import History, Rate

ANSWER_SECONDS = 15
END = 'end-of-answer'
STATUS = '''
select jsonb_build_object(
  'name', current_database(),
  'version', current_setting('server_version'),
  'connections_limit', current_setting('max_connections')::int,
  'started', extract(epoch from pg_postmaster_start_time()),
  'size', pg_database_size(current_database()),
  'stat', (select to_jsonb(d) from pg_stat_database d where datname = current_database()),
  'active', (select count(*) from pg_stat_activity
    where state = 'active' and backend_type = 'client backend' and pid <> pg_backend_pid()),
  'waiting', (select count(*) from pg_locks where not granted),
  'longest', (select coalesce(max(extract(epoch from now() - query_start)), 0) from pg_stat_activity
    where state = 'active' and backend_type = 'client backend' and pid <> pg_backend_pid()),
  'tables', (select coalesce(jsonb_agg(t), '[]') from (
    select relname as name, n_live_tup as rows, pg_total_relation_size(relid) as size,
      n_tup_ins as inserted, n_tup_upd as updated, n_tup_del as deleted
    from pg_stat_user_tables order by pg_total_relation_size(relid) desc, relname limit 30
  ) t)
);
'''
REALMS = '''
select jsonb_build_object(
  'name', r.name,
  'users', (select count(*) from users u where u.realm_id = r.id and u.anonymized_at is null),
  'mfa', (select count(*) from users u where u.realm_id = r.id and u.otp_secret is not null),
  'locked', (select count(*) from users u where u.realm_id = r.id and u.locked_until > now()),
  'clients', (select count(*) from clients c where c.realm_id = r.id
    and c.client_id not in ('admin-console', 'account-console')),
  'sessions', (select count(*) from sessions s where s.realm_id = r.id and s.expires_at > now()),
  'entered', (select count(*) from audit_events a where a.realm_id = r.id
    and a.type = 'sign_in' and a.created_at > now() - interval '1 day'),
  'failed', (select count(*) from audit_events a where a.realm_id = r.id
    and a.type = 'sign_in_failed' and a.created_at > now() - interval '1 day')
) from realms r order by r.created_at;
'''


SESSIONS = '''
select jsonb_build_object(
  'user', u.username, 'realm', r.name, 'address', s.ip_address, 'agent', s.user_agent,
  'seen', extract(epoch from s.last_seen_at)
) from sessions s join users u on u.id = s.user_id join realms r on r.id = s.realm_id
where s.expires_at > now() order by s.last_seen_at desc limit 50;
'''


class Connection:
    def __init__(self, container):
        self._process = subprocess.Popen(
            ['docker', 'exec', '-i', container, 'sh', '-c',
             'exec psql -qAt -U "${POSTGRES_USER:-postgres}" -d "${POSTGRES_DB:-${POSTGRES_USER:-postgres}}"'],
            stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
        )
        self.lock = threading.Lock()
        atexit.register(self.close)

    def ask(self, sql):
        self._process.stdin.write(f'{sql}\n\\echo {END}\n'.encode())
        self._process.stdin.flush()
        output, stdout, limit = b'', self._process.stdout.fileno(), time.monotonic() + ANSWER_SECONDS
        while not output.endswith(f'{END}\n'.encode()):
            ready, _, _ = select.select([stdout], [], [], max(0, limit - time.monotonic()))
            chunk = os.read(stdout, 65536) if ready else b''
            if not chunk:
                raise OSError('the database did not answer')
            output += chunk
        return [json.loads(line) for line in output.decode().split('\n')[:-2] if line]

    def close(self):
        self._process.kill()


connections = {}


def query(container, sql):
    connection = connections.get(container) or connections.setdefault(container, Connection(container))
    with connection.lock:
        try:
            return connection.ask(sql)
        except (OSError, ValueError):
            connection.close()
            if connections.get(container) is connection:
                del connections[container]
            return None


class Database:
    def __init__(self, app):
        self.app = app
        self.status = None
        self.answer_ms = 0
        self.operations = History()
        self.rows_read = self.rows_written = 0
        self._rate = Rate()

    @property
    def cache_hits(self):
        stat = self.status['stat']
        total = stat['blks_hit'] + stat['blks_read']
        return 100 * stat['blks_hit'] / total if total else 100

    def refresh(self, container):
        started = time.monotonic()
        answer = query(container, STATUS)
        if not answer:
            self.status = None
            return
        self.answer_ms = 1000 * (time.monotonic() - started)
        self.status = answer[0]
        stat = self.status['stat']
        self.operations.add(self._rate.per_second('operations', stat['xact_commit'] + stat['xact_rollback']))
        self.rows_read = self._rate.per_second('read', stat['tup_fetched'])
        self.rows_written = self._rate.per_second(
            'written', stat['tup_inserted'] + stat['tup_updated'] + stat['tup_deleted'])


class Databases:
    def __init__(self, apps):
        self.apps = apps
        self.all = {}
        self.realms = {}
        self.sessions = {}

    def refresh(self):
        for app in self.apps.all:
            if app.database:
                self.all.setdefault(app.key, Database(app.key)).refresh(app.database.container)
            else:
                self.all.pop(app.key, None)

    def refresh_realms(self):
        for app in self.apps.all:
            if app.is_gatehouse and app.database:
                realms = query(app.database.container, REALMS)
                if realms is not None:
                    self.realms[app.key] = realms
                sessions = query(app.database.container, SESSIONS)
                if sessions is not None:
                    self.sessions[app.key] = sessions

    def of(self, app_key=None):
        return [db for key, db in sorted(self.all.items()) if db.status and app_key in (None, key)]
