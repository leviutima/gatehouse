import json
import re
import threading
import time
from collections import Counter, deque
from dataclasses import dataclass

import words

DAY = 24 * 3600
KEPT = 60000
IDENTIFIER = re.compile(r'(?<=/)([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f-]{22}|[0-9a-f]{16,}|\d+)(?=/|$)')


@dataclass
class Request:
    at: float
    app: str
    part: str
    method: str
    path: str
    status: int
    ms: float
    size: int
    who: str
    asset: bool
    ignored: bool = False


@dataclass
class Summary:
    minute: int = 0
    hour: int = 0
    day: int = 0
    refused: int = 0
    errors: int = 0
    average: float = 0
    slowest: float = 0
    per_minute: tuple = ()


class Traffic:
    def __init__(self, apps, server):
        self.apps = apps
        self.server = server
        self.watching = False
        self._requests = deque(maxlen=KEPT)
        self._lock = threading.Lock()
        self._cache = {}

    def read(self, line, latest):
        if '"http.log.access' not in line:
            return 0
        record = json.loads(line)
        at, request, status = record['ts'], record['request'], record['status']
        if at <= latest:
            return 0
        self.watching = True
        address = request.get('client_ip') or request.get('remote_ip')
        if address in self.server.own_addresses and (record.get('user_agent') or '').startswith('curl/'):
            return at
        app, part, _ = self.apps.routes.get(request['host'], ('', '', None))
        path = request['uri'].split('?')[0]
        item = Request(
            at, app, part, request['method'], path, status, 1000 * record.get('duration', 0), record.get('size', 0),
            self.server.devices.get(address, address or ''), words.is_asset(path) or request['method'] == 'OPTIONS',
        )
        with self._lock:
            if path.endswith('/openid-connect/token') and status == 200:
                self._ignore_nonce_request(item)
            self._requests.append(item)
        return at

    def _ignore_nonce_request(self, item):
        for index in range(len(self._requests) - 1, max(-1, len(self._requests) - 30), -1):
            other = self._requests[index]
            if other.path == item.path and other.status == 400 and other.who == item.who and not other.ignored:
                other.ignored = item.at - other.at < 5
                return

    def _recent(self, seconds):
        since = time.time() - seconds
        with self._lock:
            return [item for item in self._requests if item.at >= since]

    def _cached(self, key, build):
        cached = self._cache.get(key)
        if cached and time.monotonic() - cached[0] < 1:
            return cached[1]
        value = build()
        self._cache[key] = (time.monotonic(), value)
        return value

    def summary(self, app=None, part=None):
        return self._cached(('summary', app, part), lambda: self._summary(app, part))

    def _summary(self, app, part):
        now = time.time()
        day = [r for r in self._recent(DAY) if app in (None, r.app) and part in (None, r.part)]
        hour = [r for r in day if now - r.at < 3600]
        times = sorted(r.ms for r in hour or day)
        minutes = Counter(int((now - r.at) // 60) for r in hour)
        return Summary(
            minute=sum(1 for r in hour if now - r.at < 60),
            hour=len(hour),
            day=len(day),
            refused=sum(1 for r in day if 400 <= r.status < 500 and not r.ignored),
            errors=sum(1 for r in hour if r.status >= 500),
            average=sum(times) / len(times) if times else 0,
            slowest=times[min(len(times) - 1, int(len(times) * 0.95))] if times else 0,
            per_minute=tuple(minutes[minute] for minute in range(59, -1, -1)),
        )

    def routes(self, app=None):
        return self._cached(('routes', app), lambda: self._routes(app))

    def _routes(self, app):
        groups = {}
        for item in self._recent(DAY):
            if app in (None, item.app) and not item.asset and not item.ignored:
                groups.setdefault((item.app, item.method, IDENTIFIER.sub(':id', item.path)), []).append(item)
        rows = [
            (key, method, path, len(items), sum(i.ms for i in items) / len(items), max(i.ms for i in items),
             sum(1 for i in items if i.status >= 400))
            for (key, method, path), items in groups.items()
        ]
        return sorted(rows, key=lambda row: (-row[3], row[0], row[2]))

    def live(self, app=None, limit=100):
        rows = []
        for item in reversed(self._recent(DAY)):
            if app not in (None, item.app) or item.asset or item.ignored:
                continue
            last = rows[-1][0] if rows else None
            if last and (last.app, last.method, last.path, last.status, last.who) == (
                item.app, item.method, item.path, item.status, item.who):
                rows[-1][1] += 1
            elif len(rows) >= limit:
                break
            else:
                rows.append([item, 1])
        return rows
