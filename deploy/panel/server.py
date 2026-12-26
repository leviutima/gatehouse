import json
import os
import shutil
import subprocess
import time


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


class Server:
    def __init__(self):
        self.cpu = 0
        self.memory_used = self.memory_total = 0
        self.disk_percent = 0
        self.uptime = 0
        self.devices = {}
        self.own_addresses = set()
        self.last_backup = None
        self.backup_ok = True
        self._cpu_times = None

    def refresh(self):
        fields = [int(value) for value in read('/proc/stat').split('\n')[0].split()[1:9]]
        if fields:
            idle, total = fields[3] + fields[4], sum(fields)
            if self._cpu_times and total > self._cpu_times[1]:
                self.cpu = 100 * (1 - (idle - self._cpu_times[0]) / (total - self._cpu_times[1]))
            self._cpu_times = (idle, total)
        memory = dict(line.split(':') for line in read('/proc/meminfo').strip().split('\n') if ':' in line)
        kilobytes = lambda name: int(memory.get(name, '0').split()[0])
        self.memory_total = kilobytes('MemTotal') * 1024
        self.memory_used = self.memory_total - kilobytes('MemAvailable') * 1024
        disk = shutil.disk_usage('/')
        self.disk_percent = 100 * disk.used / (disk.used + disk.free)
        self.uptime = float((read('/proc/uptime') or '0').split()[0])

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


def container_usage(container_id):
    base = f'/sys/fs/cgroup/system.slice/docker-{container_id}.scope'
    if not os.path.isdir(base):
        return 0, 0
    stat = dict(line.split() for line in read(f'{base}/memory.stat').strip().split('\n') if line)
    memory = int(read(f'{base}/memory.current') or 0) - int(stat.get('inactive_file', 0))
    cpu = read(f'{base}/cpu.stat').split('\n')[0].split()
    return max(memory, 0), int(cpu[1]) / 1e6 if len(cpu) == 2 else 0


class CpuMeter:
    def __init__(self):
        self._last = {}

    def percent(self, container_id, used_seconds):
        now = time.monotonic()
        before = self._last.get(container_id)
        self._last[container_id] = (now, used_seconds)
        if not before or now <= before[0]:
            return 0
        return max(0, 100 * (used_seconds - before[1]) / (now - before[0]))
