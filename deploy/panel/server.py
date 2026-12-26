import glob
import json
import os
import shutil
import subprocess
import time
from collections import deque

SAMPLES = 300
PHYSICAL_NETWORK = ('en', 'eth', 'wl', 'ww')


def run(*command, timeout=20):
    try:
        result = subprocess.run(command, capture_output=True, text=True, timeout=timeout, errors='replace')
    except (OSError, subprocess.TimeoutExpired):
        return ''
    return result.stdout if result.returncode == 0 else ''


def read(path):
    try:
        with open(path) as file:
            return file.read()
    except OSError:
        return ''


class History:
    def __init__(self):
        self._values = deque(maxlen=SAMPLES)

    def add(self, value):
        self._values.append(value)

    @property
    def last(self):
        return self._values[-1] if self._values else 0

    def columns(self, width):
        values = list(self._values)
        step = max(1, -(-SAMPLES // width))
        head = len(values) % step
        groups = ([values[:head]] if head else []) + [values[i:i + step] for i in range(head, len(values), step)]
        return [sum(group) / len(group) for group in groups]


class Rate:
    def __init__(self):
        self._last = {}

    def per_second(self, key, total):
        now = time.monotonic()
        before = self._last.get(key)
        self._last[key] = (now, total)
        if not before or now <= before[0] or total < before[1]:
            return 0
        return (total - before[1]) / (now - before[0])


def network_totals():
    totals = {}
    for line in read('/proc/net/dev').split('\n')[2:]:
        name, _, values = line.partition(':')
        fields = values.split()
        if len(fields) >= 9:
            totals[name.strip()] = (int(fields[0]), int(fields[8]))
    return totals


class Server:
    def __init__(self):
        self.cpu = History()
        self.memory = History()
        self.received = History()
        self.sent = History()
        self.disk_read = History()
        self.disk_written = History()
        self.cores = os.cpu_count() or 1
        self.load = 0
        self.memory_used = self.memory_total = self.memory_cached = self.swap_used = 0
        self.disk_used = self.disk_total = 0
        self.received_total = self.sent_total = 0
        self.temperature = None
        self.battery = None
        self.plugged = True
        self.uptime = 0
        self.processes = 0
        self.devices = {}
        self.own_addresses = set()
        self.last_backup = None
        self.backup_ok = True
        self._cpu_times = None
        self._rate = Rate()

    @property
    def memory_percent(self):
        return 100 * self.memory_used / self.memory_total if self.memory_total else 0

    @property
    def disk_percent(self):
        return 100 * self.disk_used / self.disk_total if self.disk_total else 0

    def refresh(self):
        fields = [int(value) for value in read('/proc/stat').split('\n')[0].split()[1:9]]
        if fields:
            idle, total = fields[3] + fields[4], sum(fields)
            if self._cpu_times and total > self._cpu_times[1]:
                self.cpu.add(100 * (1 - (idle - self._cpu_times[0]) / (total - self._cpu_times[1])))
            self._cpu_times = (idle, total)
        memory = dict(line.split(':') for line in read('/proc/meminfo').strip().split('\n') if ':' in line)
        amount = lambda name: int(memory.get(name, '0').split()[0]) * 1024
        self.memory_total = amount('MemTotal')
        self.memory_used = self.memory_total - amount('MemAvailable')
        self.memory_cached = amount('Cached') + amount('Buffers')
        self.swap_used = amount('SwapTotal') - amount('SwapFree')
        self.memory.add(self.memory_percent)
        disk = shutil.disk_usage('/')
        self.disk_used, self.disk_total = disk.used, disk.used + disk.free
        network = [total for name, total in network_totals().items() if name.startswith(PHYSICAL_NETWORK)]
        self.received_total, self.sent_total = (sum(total[index] for total in network) for index in (0, 1))
        self.received.add(self._rate.per_second('received', self.received_total))
        self.sent.add(self._rate.per_second('sent', self.sent_total))
        sectors = [0, 0]
        for line in read('/proc/diskstats').strip().split('\n'):
            fields = line.split()
            if len(fields) > 9 and os.path.isdir(f'/sys/block/{fields[2]}/device'):
                sectors = [sectors[0] + int(fields[5]), sectors[1] + int(fields[9])]
        self.disk_read.add(self._rate.per_second('read', sectors[0] * 512))
        self.disk_written.add(self._rate.per_second('written', sectors[1] * 512))
        self.uptime = float((read('/proc/uptime') or '0').split()[0])
        load = (read('/proc/loadavg') or '0 0 0 0/0').split()
        self.load, self.processes = float(load[0]), int(load[3].split('/')[1])
        self._refresh_sensors()

    def _refresh_sensors(self):
        sensors = {read(f'{path}/name').strip(): path for path in glob.glob('/sys/class/hwmon/hwmon*')}
        path = next((sensors[name] for name in ('k10temp', 'coretemp', 'cpu_thermal') if name in sensors), None)
        reading = read(f'{path}/temp1_input').strip() if path else ''
        self.temperature = int(reading) / 1000 if reading.isdigit() else None
        batteries = glob.glob('/sys/class/power_supply/BAT*')
        level = read(f'{batteries[0]}/capacity').strip() if batteries else ''
        self.battery = int(level) if level.isdigit() else None
        self.plugged = not batteries or read(f'{batteries[0]}/status').strip() != 'Discharging'

    def refresh_slow(self):
        try:
            network = json.loads(run('tailscale', 'status', '--json') or '{}')
        except ValueError:
            network = {}
        own = network.get('Self') or {}
        self.own_addresses = set(own.get('TailscaleIPs') or []) | {'127.0.0.1', '::1'}
        self.devices = {
            address: peer.get('DNSName', '').split('.')[0] or peer.get('HostName', '')
            for peer in [own, *(network.get('Peer') or {}).values()]
            for address in peer.get('TailscaleIPs') or []
        }
        backup = dict(
            line.split('=', 1)
            for line in run(
                'systemctl', 'show', 'gatehouse-backup.service', '--timestamp=unix',
                '-p', 'ExecMainExitTimestamp', '-p', 'Result',
            ).split('\n')
            if '=' in line
        )
        finished = backup.get('ExecMainExitTimestamp', '').lstrip('@')
        self.last_backup = int(finished) if finished.isdigit() else None
        self.backup_ok = backup.get('Result', 'success') == 'success'
