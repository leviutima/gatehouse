import atexit
import json
import re
import subprocess
import threading
import time
from bisect import bisect_right
from collections import deque
from dataclasses import dataclass, field

import words
from apps import service_label, split_slot
from database import query

EVENTS_KEPT = 1000
REPEAT_SECONDS = 600
HISTORY_SECONDS = 2 * 24 * 3600
AUDIT = '''
select row_to_json(e) from (
  select a.id, extract(epoch from a.created_at) as at, r.name as realm, a.type, a.actor_name,
    a.user_name, a.subject, a.client_id, a.details, a.ip_address
  from audit_events a join realms r on r.id = a.realm_id
  where a.created_at > to_timestamp({after}) order by a.created_at desc limit 300
) e order by at;
'''


@dataclass(order=True)
class Event:
    at: float
    app: str = field(compare=False)
    level: str = field(compare=False)
    actor: str = field(compare=False)
    text: str = field(compare=False)
    place: str = field(compare=False, default='')
    kind: str = field(compare=False, default='')
    minor: bool = field(compare=False, default=False)
    count: int = field(compare=False, default=1)
    reasons: dict = field(compare=False, default_factory=dict)


def open_process(command, errors):
    process = subprocess.Popen(command, stdout=subprocess.PIPE, stderr=errors, text=True, errors='replace')
    atexit.register(process.kill)
    return process


def follow(handle, *command):
    def loop():
        latest = 0
        while True:
            with open_process(command, subprocess.DEVNULL) as process:
                for line in process.stdout:
                    try:
                        latest = max(latest, handle(line, latest) or 0)
                    except (ValueError, KeyError, TypeError):
                        continue
            time.sleep(3)

    threading.Thread(target=loop, daemon=True).start()


class Feed:
    def __init__(self, apps, server):
        self.apps = apps
        self.server = server
        self._lock = threading.Lock()
        self._events = []
        self._audit_after = {}
        self._audit_seen = deque(maxlen=1000)

    def start(self):
        since = int(time.time() - HISTORY_SECONDS)
        follow(self._deploy, 'journalctl', '-f', '-u', 'gatehouse-deploy', '-u', 'gatehouse-watch',
               '-o', 'json', '-n', 'all', '--since', f'@{since}')
        follow(self._container, 'docker', 'events', '--since', str(since), '--format', '{{json .}}',
               '--filter', 'type=container', '--filter', 'event=start', '--filter', 'event=die', '--filter', 'event=oom')

    def add(self, event):
        with self._lock:
            index = bisect_right(self._events, event)
            before = next(
                (e for e in reversed(self._events[max(0, index - 6): index]) if e.app == event.app and e.minor == event.minor),
                None,
            )
            if before and self._merge(before, event):
                self._events.remove(before)
                self._events.insert(bisect_right(self._events, before), before)
                return
            self._events.insert(index, event)
            del self._events[:-EVENTS_KEPT]

    def _merge(self, before, event):
        if (before.actor, before.place) != (event.actor, event.place) or event.at - before.at > REPEAT_SECONDS:
            return False
        if before.kind == event.kind == 'sign_in_failed':
            for reason, amount in event.reasons.items():
                before.reasons[reason] = before.reasons.get(reason, 0) + amount
            before.text = words.failure_text(before.reasons)
        elif before.kind == 'installing' and event.kind == 'installed':
            before.kind, before.level = event.kind, event.level
            before.text = f'{event.text}, em {words.duration(event.at - before.at)}'
        elif (before.kind, before.text) == (event.kind, event.text):
            before.count += 1
        else:
            return False
        before.at = event.at
        return True

    def list(self, app=None):
        with self._lock:
            return [
                event for event in reversed(self._events)
                if (not event.minor if app is None else event.app == app)
            ]

    def _deploy(self, line, latest):
        record = json.loads(line)
        at, message = int(record['__REALTIME_TIMESTAMP']) / 1e6, record.get('MESSAGE') or ''
        if at <= latest or not isinstance(message, str):
            return 0
        app = next((app.key for app in self.apps.all if app.is_gatehouse), '')
        for pattern, level, actor, kind, text in (
            (r'^Active: .* Deploying (\w{7})', 'accent', 'deploy', 'installing', 'instalando a versão {0}'),
            (r'^(\w{7})\w* is live', 'accent', 'deploy', 'installed', 'versão {0} entrou no ar'),
            (r'^(\w{7})\w* did not become healthy', 'bad', 'deploy', 'refused', 'versão {0} falhou, a anterior continua no ar'),
            (r'^login failed \d+', 'bad', 'monitor', 'watch', 'o login não respondeu'),
            (r'^console failed \d+', 'bad', 'monitor', 'watch', 'o console não respondeu'),
            (r'^disk failed \d+', 'bad', 'monitor', 'watch', 'o disco está quase cheio'),
        ):
            match = re.search(pattern, message)
            if match:
                self.add(Event(at, app, level, actor, text.format(*match.groups()), kind=kind))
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
        actor = service_label(*split_slot(name))
        if attributes.get('com.docker.compose.oneoff') == 'True':
            if name == 'migrate' and action == 'die' and code != 0:
                self.add(Event(at, key, 'bad', 'deploy', 'falhou ao preparar o banco de dados', kind='migrate'))
        elif action == 'oom':
            self.add(Event(at, key, 'bad', actor, 'ficou sem memória', kind='oom'))
        elif action == 'start':
            self.add(Event(at, key, 'text', actor, 'ligou', kind='start', minor=True))
        elif code in (0, 137, 143):
            self.add(Event(at, key, 'text', actor, 'desligou', kind='stop', minor=True))
        else:
            self.add(Event(at, key, 'bad', actor, f'caiu com erro (código {code})', kind='crash'))
        return at

    def refresh_audit(self):
        for app in self.apps.all:
            if not app.is_gatehouse or not app.database:
                continue
            after = self._audit_after.get(app.key, time.time() - HISTORY_SECONDS)
            for record in query(app.database.container, AUDIT.format(after=after - 5)) or []:
                self._audit_after[app.key] = max(self._audit_after.get(app.key, 0), record['at'])
                if record['id'] in self._audit_seen:
                    continue
                self._audit_seen.append(record['id'])
                self.add(self._audit_event(app.key, record))

    def _audit_event(self, app, record):
        kind, actor = record['type'], record.get('actor_name') or record.get('user_name') or 'alguém'
        if kind == 'sign_in_failed':
            reasons = {reason: 1 for reason in record.get('details') or []}
            return Event(record['at'], app, 'warn', actor, words.failure_text(reasons), record['realm'], kind, reasons=reasons)
        return Event(record['at'], app, words.audit_level(kind), actor, words.audit_text(record), record['realm'], kind)
