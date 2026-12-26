import json
import os
import re
import urllib.request
from dataclasses import dataclass, field
from datetime import datetime

from server import Rate, network_totals, read, run

SERVICE_NAMES = {
    'backend': 'Backend',
    'api': 'API',
    'console': 'Console',
    'frontend': 'Site',
    'web': 'Site',
    'worker': 'Tarefas',
    'postgres': 'Banco de dados',
    'db': 'Banco de dados',
    'mysql': 'Banco de dados',
    'mongo': 'Banco de dados',
    'redis': 'Cache',
}
SLOTS = {'blue': 'azul', 'green': 'verde'}
ENVIRONMENT_SUFFIX = re.compile(r'[-_](production|prod)$')


def split_slot(name):
    base, _, suffix = name.rpartition('-')
    return (base, suffix) if base and suffix in SLOTS else (name, '')


def service_label(name, slot=''):
    label = SERVICE_NAMES.get(name, name.replace('-', ' ').capitalize())
    return f'{label} ({SLOTS[slot]})' if slot else label


@dataclass
class Service:
    id: str
    container: str
    name: str
    slot: str
    image: str
    version: str
    running: bool
    health: str
    restarting: bool
    exit_code: int
    started: float
    ports: list
    restarts: bool
    memory_limit: int = 0
    crashes: int = 0
    memory: int = 0
    cpu: float = 0
    received: float = 0
    sent: float = 0
    disk_written: float = 0
    standby: bool = False

    @property
    def label(self):
        return service_label(self.name, self.slot)

    @property
    def part(self):
        return service_label(self.name)

    @property
    def state(self):
        if self.restarting:
            return 'bad', 'reiniciando sem parar'
        if self.running and self.health == 'unhealthy':
            return 'bad', 'ligado, mas com problema'
        if self.running and self.health == 'starting':
            return 'warn', 'iniciando'
        if self.running:
            return 'good', 'no ar'
        if self.standby:
            return 'faint', 'reserva, desligada'
        if not self.restarts and self.exit_code == 0:
            return 'faint', 'terminou'
        return 'bad', 'parado'


@dataclass
class App:
    key: str
    name: str
    services: list = field(default_factory=list)
    addresses: list = field(default_factory=list)

    @property
    def is_gatehouse(self):
        return any('gatehouse-backend' in service.image for service in self.services)

    @property
    def database(self):
        return next((s for s in self.services if s.running and 'postgres' in s.image), None)

    @property
    def active(self):
        return [service for service in self.services if service.running]

    @property
    def relevant(self):
        return [service for service in self.services if service.running or service.state[0] == 'bad']

    @property
    def version(self):
        return next((s.version for s in self.active if s.version), '')

    @property
    def started(self):
        versioned = [s.started for s in self.active if s.version] or [s.started for s in self.active]
        return max(versioned, default=0)

    @property
    def memory(self):
        return sum(service.memory for service in self.services)

    @property
    def cpu(self):
        return sum(service.cpu for service in self.services)

    @property
    def received(self):
        return sum(service.received for service in self.services)

    @property
    def sent(self):
        return sum(service.sent for service in self.services)

    @property
    def state(self):
        levels = [service.state[0] for service in self.services]
        if not self.active:
            return 'bad', 'parada'
        if 'bad' in levels:
            return 'bad', 'com problema'
        slots = {(s.name, s.slot) for s in self.active if s.slot}
        if 'warn' in levels or any((name, 'blue') in slots and (name, 'green') in slots for name, _ in slots):
            return 'warn', 'atualizando'
        return 'good', 'no ar'


def app_name(project):
    return ENVIRONMENT_SUFFIX.sub('', project).replace('-', ' ').replace('_', ' ').title()


def timestamp(text):
    match = re.match(r'(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d)', text or '')
    if not match or match[1].startswith('0001'):
        return 0
    return datetime.fromisoformat(match[1] + '+00:00').timestamp()


def read_service(container):
    config, state = container['Config'], container['State']
    labels = config.get('Labels') or {}
    name, slot = split_slot(labels.get('com.docker.compose.service') or container['Name'].lstrip('/'))
    bindings = (container['HostConfig'].get('PortBindings') or {}).values()
    return Service(
        id=container['Id'],
        container=container['Name'].lstrip('/'),
        name=name,
        slot=slot,
        image=config['Image'],
        version=(labels.get('org.opencontainers.image.revision') or '')[:7],
        running=state['Running'],
        health=(state.get('Health') or {}).get('Status', ''),
        restarting=state['Restarting'],
        exit_code=state['ExitCode'],
        memory_limit=container['HostConfig'].get('Memory') or 0,
        crashes=container.get('RestartCount') or 0,
        started=timestamp(state['StartedAt']),
        ports=[port['HostPort'] for binding in bindings for port in binding or []],
        restarts=container['HostConfig']['RestartPolicy']['Name'] not in ('', 'no'),
    )


def read_routes():
    try:
        with urllib.request.urlopen('http://127.0.0.1:2019/config/apps/http/servers', timeout=3) as answer:
            servers = json.load(answer) or {}
    except (OSError, ValueError):
        return None
    routes = {}

    def dials(node):
        if isinstance(node, dict):
            if 'dial' in node:
                yield node['dial'].rpartition(':')[2]
            for value in node.values():
                yield from dials(value)
        elif isinstance(node, list):
            for value in node:
                yield from dials(value)

    for server in servers.values():
        port = (server.get('listen') or [':443'])[0].rpartition(':')[2]
        for route in server.get('routes') or []:
            for match in route.get('match') or []:
                for host in match.get('host') or []:
                    routes[host if port in ('80', '443') else f'{host}:{port}'] = set(dials(route))
    return routes


class Apps:
    def __init__(self):
        self.all = []
        self.routes = {}
        self.docker_ok = True
        self._rate = Rate()
        self._links = {}

    def refresh(self):
        listing = run('docker', 'ps', '-aq', '--no-trunc')
        self.docker_ok = bool(listing) or bool(run('docker', 'info', '-f', '{{.ID}}'))
        ids = listing.split()
        try:
            containers = json.loads(run('docker', 'inspect', *ids) or '[]') if ids else []
        except ValueError:
            containers = []
        if ids and not containers:
            return
        apps = {}
        network = network_totals()
        for container in containers:
            labels = container['Config'].get('Labels') or {}
            if labels.get('com.docker.compose.oneoff') == 'True':
                continue
            key = labels.get('com.docker.compose.project') or container['Name'].lstrip('/')
            app = apps.setdefault(key, App(key, app_name(key)))
            service = read_service(container)
            if service.running:
                self._measure(service, network)
            app.services.append(service)
        routes = read_routes()
        if routes is None:
            routes = {host: ports for host, (_, _, ports) in self.routes.items()}
        found = {}
        for app in apps.values():
            running = {(s.name, s.slot) for s in app.services if s.running}
            for service in app.services:
                service.standby = bool(service.slot) and not service.running and any(
                    name == service.name and slot != service.slot for name, slot in running
                )
            app.services.sort(key=lambda s: (not s.running, s.label))
            for host, ports in routes.items():
                service = next((s for s in app.services if ports & set(s.ports)), None)
                if service:
                    found[host] = (app.key, service.part, ports)
                    app.addresses.append((service.part, f'https://{host}'))
        self.routes = found
        self.all = sorted(apps.values(), key=lambda app: app.name)

    def _measure(self, service, network):
        base = f'/sys/fs/cgroup/system.slice/docker-{service.id}.scope'
        if not os.path.isdir(base):
            return
        stat = dict(line.split() for line in read(f'{base}/memory.stat').strip().split('\n') if line)
        service.memory = max(int(read(f'{base}/memory.current') or 0) - int(stat.get('inactive_file', 0)), 0)
        cpu = read(f'{base}/cpu.stat').split('\n')[0].split()
        if len(cpu) == 2:
            service.cpu = 100 * self._rate.per_second((service.id, 'cpu'), int(cpu[1]) / 1e6)
        written = sum(int(value) for value in re.findall(r'wbytes=(\d+)', read(f'{base}/io.stat')))
        service.disk_written = self._rate.per_second((service.id, 'disk'), written)
        interface = self._interface(service)
        if interface in network:
            sent, received = network[interface]
            service.received = self._rate.per_second((service.id, 'received'), received)
            service.sent = self._rate.per_second((service.id, 'sent'), sent)

    def _interface(self, service):
        key = (service.id, service.started)
        if key not in self._links:
            index = run('docker', 'exec', service.container, 'cat', '/sys/class/net/eth0/iflink', timeout=5).strip()
            self._links[key] = next(
                (name for name in os.listdir('/sys/class/net') if index and read(f'/sys/class/net/{name}/ifindex').strip() == index),
                None,
            )
        return self._links[key]

    def find(self, key):
        return next((app for app in self.all if app.key == key), None)
