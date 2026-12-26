import atexit
import json
import re
import subprocess
import threading
import time
from bisect import bisect_right
from collections import deque
from dataclasses import dataclass, field
from datetime import datetime

import words
from apps import service_label, split_slot

EVENTS_KEPT = 3000
REPEAT_SECONDS = 20
ACCESS_HISTORY = '-6h'
HISTORY_SECONDS = 24 * 3600
AUDIT_QUERY = '''
select row_to_json(e) from (
  select a.id, extract(epoch from a.created_at) as at, r.name as realm, a.type, a.actor_name,
    a.user_name, a.subject, a.client_id, a.details, a.ip_address
  from audit_events a join realms r on r.id = a.realm_id
  where a.created_at > to_timestamp({after}) order by a.created_at desc limit 300
) e order by at;
'''
NUMBERS_QUERY = '''
select json_build_object(
  'users', (select count(*) from users where anonymized_at is null),
  'locked', (select count(*) from users where locked_until > now()),
  'realms', (select count(*) from realms),
  'clients', (select count(*) from clients where client_id not in ('admin-console', 'account-console')),
  'sessions', (select count(*) from sessions where expires_at > now()),
  'size', pg_database_size(current_database())
);
'''


@dataclass(order=True)
class Event:
    at: float
    app: str = field(compare=False)
    level: str = field(compare=False)
    text: str = field(compare=False)
    who: str = field(compare=False, default='')
    detail: str = field(compare=False, default='')
    important: bool = field(compare=False, default=True)
    count: int = field(compare=False, default=1)
    asked_nonce: bool = field(compare=False, default=False)


def open_process(command, errors):
    process = subprocess.Popen(command, stdout=subprocess.PIPE, stderr=errors, text=True, errors='replace')
    atexit.register(process.kill)
    return process


def query(container, sql):
    try:
        result = subprocess.run(
            ['docker', 'exec', '-i', container, 'sh', '-c', 'psql -qAt -U "$POSTGRES_USER" -d "$POSTGRES_DB"'],
            input=sql, capture_output=True, text=True, timeout=15,
        )
    except (OSError, subprocess.TimeoutExpired):
        return None
    if result.returncode != 0:
        return None
    return [json.loads(line) for line in result.stdout.split('\n') if line]


class Feed:
    def __init__(self, apps, server):
        self.apps = apps
        self.server = server
        self.lock = threading.Lock()
        self.events = []
        self.requests = {}
        self.numbers = {}
        self.watching_requests = False
        self._audit_after = {}
        self._audit_seen = deque(maxlen=1000)

    def start(self):
        since = int(time.time() - HISTORY_SECONDS)
        for target, *args in (
            (self._follow, self._access, 'journalctl', '-f', '-u', 'caddy', '-o', 'cat', '-n', 'all', '--since', ACCESS_HISTORY),
            (self._follow, self._deploy, 'journalctl', '-f', '-u', 'gatehouse-deploy', '-u', 'gatehouse-watch', '-o', 'json', '-n', 'all', '--since', f'@{since}'),
            (self._follow, self._container, 'docker', 'events', '--since', str(since), '--format', '{{json .}}',
             '--filter', 'type=container', '--filter', 'event=start', '--filter', 'event=die', '--filter', 'event=oom'),
        ):
            threading.Thread(target=target, args=args, daemon=True).start()

    def add(self, event):
        with self.lock:
            index = bisect_right(self.events, event)
            last = self.events[index - 1] if index else None
            same = last and (last.app, last.text, last.who, last.level, last.detail) == (
                event.app, event.text, event.who, event.level, event.detail)
            if same and 0 <= event.at - last.at < REPEAT_SECONDS:
                last.count += 1
                last.at = event.at
                return
            self.events.insert(index, event)
            del self.events[:-EVENTS_KEPT]

    def list(self, app=None, important=False):
        with self.lock:
            return [
                event for event in reversed(self.events)
                if (app is None or event.app == app) and (event.important or not important)
            ]

    def traffic(self, app):
        now = time.time()
        with self.lock:
            requests = list(self.requests.get(app, ()))
        minute = sum(1 for at, _ in requests if now - at < 60)
        errors = sum(1 for at, status in requests if now - at < 3600 and status >= 500)
        return minute, errors

    def device(self, address):
        return self.server.devices.get(address, address or '')

    def _follow(self, handle, *command):
        latest = 0
        while True:
            with open_process(command, subprocess.DEVNULL) as process:
                for line in process.stdout:
                    try:
                        at = handle(line, latest)
                    except (ValueError, KeyError, TypeError):
                        continue
                    latest = max(latest, at or 0)
            time.sleep(3)

    def _access(self, line, latest):
        if '"http.log.access' not in line:
            return 0
        record = json.loads(line)
        at, request, status = record['ts'], record['request'], record['status']
        if at <= latest:
            return 0
        self.watching_requests = True
        address = request.get('client_ip') or request.get('remote_ip')
        agent = record.get('user_agent') or ''
        if address in self.server.own_addresses and agent.startswith('curl/'):
            return at
        app_key, part, _ = self.apps.routes.get(request['host'], ('', '', None))
        app = self.apps.find(app_key)
        path = request['uri'].split('?')[0]
        with self.lock:
            self.requests.setdefault(app_key, deque(maxlen=20000)).append((at, status))
        if status < 400 and words.is_asset(path) or status == 304 or request['method'] == 'OPTIONS':
            return at
        level, result = words.outcome(status)
        who = self.device(address)
        gatehouse = bool(app and app.is_gatehouse)
        token = gatehouse and path.endswith('/openid-connect/token')
        if token and status == 200:
            self._drop_nonce_request(at, who)
        text = words.request_text(request['method'], path, gatehouse, part)
        if status >= 400:
            text += f': {result}'
        self.add(Event(
            at, app_key, level, text, who,
            f"{part + '  ' if part else ''}{request['method']} {path}  {status}",
            important=status >= 500,
            asked_nonce=token and status == 400,
        ))
        return at

    def _drop_nonce_request(self, at, who):
        with self.lock:
            for index in range(len(self.events) - 1, max(-1, len(self.events) - 30), -1):
                event = self.events[index]
                if event.asked_nonce and event.who == who and abs(at - event.at) < 5:
                    if event.count > 1:
                        event.count -= 1
                    else:
                        del self.events[index]
                    return

    def _deploy(self, line, latest):
        record = json.loads(line)
        at, message = int(record['__REALTIME_TIMESTAMP']) / 1e6, record.get('MESSAGE') or ''
        if at <= latest or not isinstance(message, str):
            return 0
        app = next((app.key for app in self.apps.all if app.is_gatehouse), '')
        for pattern, level, text in (
            (r'^Active: .* Deploying (\w{7})', 'info', 'Versão nova {0} chegou, instalando'),
            (r'^(\w{7})\w* is live', 'good', 'Versão {0} entrou no ar'),
            (r'^(\w{7})\w* did not become healthy', 'bad', 'Versão {0} não funcionou, a anterior continua no ar'),
            (r'^login failed (\d+)', 'bad', 'O login não respondeu à verificação ({0}ª vez seguida)'),
            (r'^console failed (\d+)', 'bad', 'O console não respondeu à verificação ({0}ª vez seguida)'),
            (r'^disk failed (\d+)', 'bad', 'O disco está quase cheio'),
        ):
            match = re.search(pattern, message)
            if match:
                self.add(Event(at, app, level, text.format(*match.groups()), 'servidor'))
        return at

    def _container(self, line, latest):
        record = json.loads(line)
        at, attributes = record['timeNano'] / 1e9, record['Actor']['Attributes']
        if at <= latest:
            return 0
        action = record['Action']
        key = attributes.get('com.docker.compose.project') or attributes['name']
        name = attributes.get('com.docker.compose.service') or attributes['name']
        code = int(attributes.get('exitCode') or 0)
        label = service_label(*split_slot(name))
        if attributes.get('com.docker.compose.oneoff') == 'True':
            if name == 'migrate' and action == 'die':
                text = 'Banco de dados preparado para a versão nova' if code == 0 else 'Falhou ao preparar o banco de dados'
                self.add(Event(at, key, 'info' if code == 0 else 'bad', text, 'servidor'))
            return at
        if action == 'oom':
            self.add(Event(at, key, 'bad', f'{label}: ficou sem memória', 'servidor'))
        elif action == 'start':
            self.add(Event(at, key, 'info', f'{label}: ligou', 'servidor', important=False))
        elif code in (0, 137, 143):
            self.add(Event(at, key, 'info', f'{label}: desligou', 'servidor', important=False))
        else:
            self.add(Event(at, key, 'bad', f'{label}: caiu com erro (código {code})', 'servidor'))
        return at

    def refresh_audit(self):
        for app in self.apps.all:
            if not app.is_gatehouse or not app.database:
                continue
            after = self._audit_after.get(app.key, time.time() - HISTORY_SECONDS)
            for record in query(app.database.container, AUDIT_QUERY.format(after=after - 5)) or []:
                self._audit_after[app.key] = max(self._audit_after.get(app.key, 0), record['at'])
                if record['id'] in self._audit_seen:
                    continue
                self._audit_seen.append(record['id'])
                self.add(Event(
                    record['at'], app.key, words.audit_level(record['type']), words.audit_text(record),
                    self.device(record.get('ip_address')), 'auditoria',
                ))

    def refresh_numbers(self):
        for app in self.apps.all:
            if app.is_gatehouse and app.database:
                numbers = query(app.database.container, NUMBERS_QUERY)
                if numbers:
                    self.numbers[app.key] = numbers[0]


ANSI = re.compile(r'\x1b\[[0-9;]*m')
ROUTINE = re.compile(
    r'RouterExplorer|RoutesResolver|InstanceLoader|NestFactory|checkpoint (starting|complete)|Go-http-client'
    r'|"Wget|"curl/|docker-entrypoint|\[notice\]|listen-on-ipv6|automatic vacuum',
)
NEST = re.compile(r'^\[Nest\] \d+\s+- .*? (AM|PM)\s+(LOG|WARN|ERROR|DEBUG|VERBOSE|FATAL)\s+')
POSTGRES = re.compile(r'^\d{4}-\d\d-\d\d [\d:.]+ \w+ \[\d+\] ')
NGINX = re.compile(r'^\S+ - \S+ \[[^\]]+\] "(\S+) (\S+)[^"]*" (\d{3}) .*"([^"]*)"$')


@dataclass
class LogLine:
    at: float
    text: str
    level: str
    routine: bool


def read_log(line):
    stamp, _, text = ANSI.sub('', line.rstrip('\n')).partition(' ')
    try:
        at = datetime.fromisoformat(stamp[:19] + '+00:00').timestamp()
    except ValueError:
        at, text = 0, line.rstrip('\n')
    routine = bool(ROUTINE.search(text))
    level = 'plain'
    if re.search(r'\b(ERROR|FATAL|PANIC|Error|error|panic)\b', text):
        level = 'bad'
    elif re.search(r'\b(WARN|WARNING|warn|warning)\b', text):
        level = 'warn'
    nginx = NGINX.match(text)
    if nginx:
        status = int(nginx[3])
        level = words.outcome(status)[0]
        text = f"{nginx[3]}  {nginx[1]} {nginx[2].split('?')[0]}  {nginx[4] if nginx[4] != '-' else ''}"
    text = POSTGRES.sub('', NEST.sub('', text)).expandtabs(2)
    return LogLine(at, ''.join(c if c.isprintable() else ' ' for c in text), level, routine)


class LogTail:
    def __init__(self, container):
        self.container = container
        self.lines = deque(maxlen=4000)
        self._process = open_process(
            ['docker', 'logs', '-f', '--tail', '1500', '--timestamps', container], subprocess.STDOUT,
        )
        threading.Thread(target=self._read, daemon=True).start()

    def _read(self):
        for line in self._process.stdout:
            self.lines.append(read_log(line))

    def close(self):
        self._process.kill()
        self._process.wait()
