import re
import subprocess
import threading
from collections import deque
from dataclasses import dataclass
from datetime import datetime

from feed import open_process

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
    level = 'text'
    if re.search(r'\b(ERROR|FATAL|PANIC|Error|error|panic)\b', text):
        level = 'bad'
    elif re.search(r'\b(WARN|WARNING|warn|warning)\b', text):
        level = 'warn'
    nginx = NGINX.match(text)
    if nginx:
        status = int(nginx[3])
        level = 'bad' if status >= 500 else 'warn' if status >= 400 else 'text'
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
