import time

import words
from canvas import Canvas

LIMIT = 90
BACKUP_LIMIT = 36 * 3600
METHODS = {'GET': 'cyan', 'POST': 'good', 'PUT': 'warn', 'PATCH': 'warn', 'DELETE': 'bad'}


def usage_style(percent):
    return 'bad' if percent >= LIMIT else 'warn' if percent >= LIMIT - 20 else 'good'


def status_style(status):
    return 'bad' if status >= 500 else 'warn' if status >= 400 else 'good' if status < 300 else 'faint'


def time_style(ms):
    return 'bad' if ms >= 1500 else 'warn' if ms >= 500 else 'text'


class View:
    def __init__(self, server, apps, traffic, databases, feed):
        self.server = server
        self.apps = apps
        self.traffic = traffic
        self.databases = databases
        self.feed = feed
        self.app_key = None
        self.tab = 0
        self.routine = False
        self.scroll = 0
        self.paused = False
        self.log = None

    @property
    def app(self):
        return self.apps.find(self.app_key) if self.app_key else None

    @property
    def tabs(self):
        return [None, *self.app.relevant] if self.app else [None]

    def problems(self):
        found = []
        if not self.apps.docker_ok:
            found.append('O Docker não está respondendo: nenhuma aplicação pode ser vista daqui.')
        for app in self.apps.all:
            level, state = app.state
            if level == 'bad':
                parts = ', '.join(f'{s.label}: {s.state[1]}' for s in app.services if s.state[0] == 'bad')
                found.append(f'{app.name} está {state}. {parts}')
            errors = self.traffic.summary(app.key).errors
            if errors:
                found.append(f'{app.name} teve {words.plural(errors, "erro", "erros")} na última hora.')
        server = self.server
        if server.disk_percent >= LIMIT:
            found.append(f'O disco está {server.disk_percent:.0f}% cheio.')
        if server.memory_percent >= LIMIT:
            found.append('A memória do servidor está no fim.')
        if server.temperature and server.temperature >= LIMIT:
            found.append(f'O processador está a {server.temperature:.0f} °C.')
        if not server.plugged:
            found.append(f'O servidor está na bateria, com {server.battery}%.')
        if not server.backup_ok:
            found.append('O último backup falhou.')
        elif server.last_backup and time.time() - server.last_backup > BACKUP_LIMIT:
            found.append(f'O último backup foi {words.ago(server.last_backup)}.')
        return found

    def render(self, width, height):
        canvas = Canvas(width, height)
        problems = self.problems()
        self._header(canvas, problems)
        top = 1
        for problem in problems[:4]:
            canvas.put(1, top, f'● {problem}', 'bad', width - 2)
            top += 1
        app = self.app
        if app:
            self._app(canvas, app, top, height - 1)
        else:
            self._home(canvas, top, height - 1)
        self._keys(canvas, app)
        return list(canvas.lines())

    def _header(self, canvas, problems):
        now = time.localtime()
        x = canvas.put(1, 0, 'SERVIDOR', 'title')
        x = canvas.put(x + 2, 0, f'{words.WEEKDAYS[now.tm_wday]} {time.strftime("%d/%m  %H:%M:%S", now)}', 'text')
        canvas.put(x + 2, 0, f'ligado há {words.duration(self.server.uptime)}', 'faint')
        text = f'● {words.plural(len(problems), "problema", "problemas")}' if problems else '● tudo funcionando'
        x = canvas.width - len(text) - 1
        canvas.put(x, 0, text, 'bad' if problems else 'good')
        if self.paused:
            canvas.put(x - 11, 0, ' PAUSADO ', 'selected')

    def _keys(self, canvas, app):
        keys = [('0', 'início'), ('←→', 'abas')] if app else [('1-9', 'abrir aplicação')]
        if app and self.tab:
            keys.append(('r', 'esconder rotina' if self.routine else 'mostrar tudo'))
        keys += [('↑↓', 'rolar'), ('p', 'continuar' if self.paused else 'pausar'), ('q', 'sair')]
        x = 1
        for key, label in keys:
            x = canvas.put(x, canvas.height - 1, f' {key} ', 'selected')
            x = canvas.put(x + 1, canvas.height - 1, label, 'faint') + 3

    def _home(self, canvas, top, bottom):
        width = canvas.width
        if width >= 150:
            top = self._server(canvas, top)
        else:
            top = self._server_line(canvas, top)
        limit = max(6, (bottom - top) // 2)
        apps = self.apps.all
        for folded in (set(), {app.key for app in apps if app.state[0] == 'good'}, {app.key for app in apps}):
            rows = sum(1 if app.key in folded else 1 + len(app.relevant) for app in apps) or 1
            if rows + 3 <= limit:
                break
        top = self._applications(canvas, top, min(rows + 3, limit), apps, 'APLICAÇÕES', folded=folded)
        self._details(canvas, top, bottom, None)

    def _app(self, canvas, app, top, bottom):
        top = self._applications(canvas, top, len(app.services) + 4 + (1 if app.addresses else 0), [app], app.name.upper(), True)
        self.tab = min(self.tab, len(self.tabs) - 1)
        x = 1
        for index, service in enumerate(self.tabs):
            label = f' {service.label if service else "Visão geral"} '
            x = canvas.put(x, top, label, 'selected' if index == self.tab else 'faint') + 1
        if self.tab:
            self._log(canvas, 0, top + 1, canvas.width, bottom - top - 1, self.tabs[self.tab])
        else:
            self._details(canvas, top + 1, bottom, app.key)

    def _details(self, canvas, top, bottom, app):
        width, room = canvas.width, bottom - top
        if width < 150 or room < 22:
            half = room // 2
            self._timeline(canvas, 0, top, width, room - half, app)
            self._live(canvas, 0, top + room - half, width, half, app)
            return
        databases = self.databases.of(app)
        tables = max([len(db.status['tables']) + 9 for db in databases[:1]], default=0)
        middle = max(9, min(max(tables, len(self.traffic.routes(app)) + 3), 20, room // 2 - 1))
        realms = [realm for key, items in self.databases.realms.items() if app in (None, key) for realm in items]
        panels = [(self._routes, 4), *([(self._database, 3)] if databases else []), *([(self._login, 3)] if realms else [])]
        x, share = 0, sum(weight for _, weight in panels)
        for index, (draw, weight) in enumerate(panels):
            size = width - x if index == len(panels) - 1 else width * weight // share
            draw(canvas, x, top, size, middle, app)
            x += size
        live = width * 58 // 100
        self._live(canvas, 0, top + middle, live, room - middle, app)
        self._timeline(canvas, live, top + middle, width - live, room - middle, app)

    def _server(self, canvas, top):
        server, height = self.server, 7
        widths = [canvas.width // 5] * 4
        widths.append(canvas.width - sum(widths))
        x = 0
        boxes = ('PROCESSADOR', 'MEMÓRIA', 'REDE', 'DISCO', 'NOTEBOOK')
        for index, (title, width) in enumerate(zip(boxes, widths)):
            canvas.box(x, top, width, height, title, 'últimos 10 min' if index < 3 and width >= 36 else '')
            inner, left = width - 4, x + 2
            if index == 0:
                percent = server.cpu.last
                end = canvas.put(left, top + 1, f'{percent:.0f}%', 'strong')
                canvas.put(end + 2, top + 1, f'{server.cores} núcleos   carga {words.number(server.load, 2)}', 'faint')
                canvas.graph(left, top + 2, inner, 4, server.cpu.columns(inner), usage_style(percent), 100)
            elif index == 1:
                end = canvas.put(left, top + 1, words.size(server.memory_used), 'strong')
                end = canvas.put(end, top + 1, f' de {words.size(server.memory_total)}', 'faint')
                canvas.put(end + 2, top + 1, f'swap {words.size(server.swap_used)}', 'faint')
                canvas.graph(left, top + 2, inner, 4, server.memory.columns(inner), usage_style(server.memory_percent), 100)
            elif index == 2:
                half = (inner - 2) // 2
                for column, (arrow, history, style) in enumerate((('↓', server.received, 'cyan'), ('↑', server.sent, 'magenta'))):
                    start = left + column * (half + 2)
                    canvas.put(start, top + 1, f'{arrow} {words.size(history.last)}/s', 'strong', half)
                    canvas.graph(start, top + 2, half, 4, history.columns(half), style, least=50 * 1024)
            elif index == 3:
                end = canvas.put(left, top + 1, f'{server.disk_percent:.0f}%', 'strong')
                canvas.put(end + 2, top + 1, f'{words.size(server.disk_total - server.disk_used)} livres de {words.size(server.disk_total)}', 'faint')
                canvas.bar(left, top + 2, inner, server.disk_percent / 100, usage_style(server.disk_percent))
                self._pairs(canvas, left, top + 4, inner, [
                    ('lendo', f'{words.size(server.disk_read.last)}/s', 'text'),
                    ('gravando', f'{words.size(server.disk_written.last)}/s', 'text'),
                ])
            else:
                heat = server.temperature
                battery = '-' if server.battery is None else f'{server.battery}% {"na tomada" if server.plugged else "na bateria"}'
                self._pairs(canvas, left, top + 1, inner, [
                    ('temperatura', f'{heat:.0f} °C' if heat else '-', usage_style(heat or 0)),
                    ('energia', battery, 'text' if server.plugged else 'bad'),
                    ('último backup', words.ago(server.last_backup), 'text' if server.backup_ok else 'bad'),
                    ('processos', words.number(server.processes), 'text'),
                ])
            x += width
        return top + height

    def _server_line(self, canvas, top):
        server, x = self.server, 1
        for label, percent in (('cpu', server.cpu.last), ('memória', server.memory_percent), ('disco', server.disk_percent)):
            x = canvas.put(x, top, f'{label} ', 'faint')
            x = canvas.bar(x, top, 8, percent / 100, usage_style(percent))
            x = canvas.put(x, top, f' {percent:.0f}%', 'strong') + 3
        canvas.put(x, top, f'backup {words.ago(server.last_backup)}', 'faint')
        return top + 1

    def _pairs(self, canvas, x, y, width, pairs, label=15):
        for row, (name, value, style) in enumerate(pairs):
            canvas.put(x, y + row, name, 'faint', min(label, width))
            canvas.put(x + label, y + row, value, style, max(0, width - label))

    @property
    def _names(self):
        return {app.key: app.name for app in self.apps.all}

    def _owner_width(self, app):
        if app is not None or len(self.apps.all) < 2:
            return 0
        return min(16, max(len(name) for name in self._names.values()) + 2)

    def _applications(self, canvas, top, height, apps, title, complete=False, folded=()):
        width = canvas.width
        canvas.box(0, top, width, height, title, 'acessos e tempos da última hora')
        columns = [
            ('', 3), ('nome', 24), ('situação', 24), ('versão', 9), ('no ar há', 13), ('processador', 15), ('memória', 27),
            ('rede ↓', 11), ('rede ↑', 11), ('/min', 6), ('1 h', 7), ('24 h', 7), ('média', 9), ('p95', 9),
            ('recusados', 11), ('erros', 7), ('última hora', 0),
        ]
        if width < 150:
            kept = ('', 'nome', 'situação', 'no ar há', '/min', '1 h', 'erros', 'média', 'versão')
            columns = [column for column in columns if column[0] in kept]
        places, x = {}, 2
        for name, size in columns:
            size = size or width - x - 2
            if x + size > width - 1:
                break
            places[name] = (x, size)
            right = name in ('/min', '1 h', '24 h', 'média', 'p95', 'recusados', 'erros')
            canvas.put(x, top + 1, name, 'faint', size - (2 if right else 0), 'right' if right else 'left')
            x += size
        row = top + 2
        for index, app in enumerate(self.apps.all, 1):
            if app not in apps:
                continue
            if row == top + height - 2 and index < len(self.apps.all) and not complete:
                hidden = words.plural(len(self.apps.all) - index + 1, 'aplicação', 'aplicações')
                canvas.put(5, row, f'mais {hidden} que não cabem aqui', 'warn')
                break
            if row >= top + height - 1:
                break
            self._row(canvas, row, places, index if index < 10 else '', app.name, app, self.traffic.summary(app.key), True)
            row += 1
            parts = app.services if complete else [] if app.key in folded else app.relevant
            for position, service in enumerate(parts):
                if row >= top + height - 1:
                    break
                branch = '└' if position == len(parts) - 1 else '├'
                summary = self.traffic.summary(app.key, service.part)
                routed = service.running and any(part == service.part for part, _ in app.addresses)
                self._row(canvas, row, places, '', f'{branch} {service.label}', service, summary if routed else None, False)
                row += 1
            if complete and app.addresses and row < top + height - 1:
                canvas.put(5, row, '   '.join(address for _, address in app.addresses), 'accent', width - 8)
        if not apps:
            canvas.put(2, row, 'Nenhuma aplicação instalada.', 'faint')
        return top + height

    def _row(self, canvas, y, places, key, name, item, summary, main):
        def put(column, text, style='text', align='left'):
            if column in places:
                x, size = places[column]
                canvas.put(x, y, text, style, size - (2 if align == 'right' else 1), align)

        level, state = item.state
        running = main or item.running
        put('', key, 'accent')
        put('nome', name, 'strong' if main else 'text' if running else 'faint')
        put('situação', f'● {state}', level)
        put('versão', item.version, 'text' if running else 'faint')
        if not running or not item.started:
            return
        put('no ar há', words.duration(time.time() - item.started))
        if 'processador' in places:
            x, _ = places['processador']
            canvas.bar(x, y, 6, item.cpu / 100, usage_style(item.cpu))
            canvas.put(x + 7, y, f'{words.number(item.cpu, 1)}%', 'text')
        if 'memória' in places:
            x, _ = places['memória']
            if main:
                canvas.put(x, y, words.size(item.memory), 'text')
            elif item.memory_limit:
                share = 100 * item.memory / item.memory_limit
                canvas.bar(x, y, 6, share / 100, usage_style(share))
                canvas.put(x + 7, y, f'{words.size(item.memory)} de {words.size(item.memory_limit)}', 'text')
            else:
                canvas.put(x + 7, y, words.size(item.memory), 'text')
        put('rede ↓', f'{words.size(item.received)}/s')
        put('rede ↑', f'{words.size(item.sent)}/s')
        if not summary or not self.traffic.watching:
            return
        put('/min', words.number(summary.minute), 'strong' if summary.minute else 'faint', 'right')
        put('1 h', words.number(summary.hour), 'text', 'right')
        put('24 h', words.number(summary.day), 'text', 'right')
        if summary.day:
            put('média', words.milliseconds(summary.average), time_style(summary.average), 'right')
            put('p95', words.milliseconds(summary.slowest), time_style(summary.slowest), 'right')
        put('recusados', words.number(summary.refused), 'warn' if summary.refused else 'faint', 'right')
        put('erros', words.number(summary.errors), 'bad' if summary.errors else 'faint', 'right')
        if 'última hora' in places:
            x, size = places['última hora']
            values = summary.per_minute[-min(size, 60):]
            canvas.graph(x, y, len(values), 1, values, 'accent')

    def _routes(self, canvas, x, top, width, height, app):
        rows = self.traffic.routes(app)
        canvas.box(x, top, width, height, 'ROTAS MAIS USADAS', '24 h')
        owner = self._owner_width(app)
        path = width - 4 - 8 - 7 - 10 - 10 - 7
        for name, offset, size, align in (
            ('método', 0, 8, 'left'), ('rota', 8, path, 'left'), ('vezes', 8 + path, 7, 'right'),
            ('média', 15 + path, 10, 'right'), ('máxima', 25 + path, 10, 'right'), ('falhas', 35 + path, 7, 'right'),
        ):
            canvas.put(x + 2 + offset, top + 1, name, 'faint', size, align)
        for index, (key, method, route, amount, average, maximum, failed) in enumerate(rows[: height - 3]):
            y = top + 2 + index
            canvas.put(x + 2, y, method, METHODS.get(method, 'text'), 8)
            canvas.put(x + 10, y, self._names.get(key, ''), 'accent', max(0, owner - 1))
            canvas.put(x + 10 + owner, y, route, 'text', path - owner - 1)
            canvas.put(x + 10 + path, y, words.number(amount), 'strong', 7, 'right')
            canvas.put(x + 17 + path, y, words.milliseconds(average), time_style(average), 10, 'right')
            canvas.put(x + 27 + path, y, words.milliseconds(maximum), time_style(maximum), 10, 'right')
            canvas.put(x + 37 + path, y, failed or '-', 'warn' if failed else 'faint', 7, 'right')
        if not rows:
            canvas.put(x + 2, top + 2, 'Nenhum acesso ainda.', 'faint', width - 4)

    def _database(self, canvas, x, top, width, height, app):
        databases = self.databases.of(app)
        if len(databases) > 1:
            self._database_list(canvas, x, top, width, height, databases)
            return
        db = databases[0]
        status = db.status
        stat = status['stat']
        canvas.box(x, top, width, height, 'BANCO DE DADOS', f'postgres {status["version"].split(" ")[0]}')
        left, inner = x + 2, width - 4
        half = inner // 2
        self._pairs(canvas, left, top + 1, half - 1, [
            ('tamanho', words.size(status['size']), 'strong'),
            ('conexões', f'{stat["numbackends"]} de {status["connections_limit"]}', 'text'),
            ('ocupadas', words.number(status['active']), 'text'),
            ('na fila', words.number(status['waiting']), 'bad' if status['waiting'] else 'text'),
        ], 11)
        self._pairs(canvas, left + half, top + 1, inner - half, [
            ('operações', f'{words.number(db.operations.last, 1)}/s', 'strong'),
            ('lendo', f'{words.number(db.rows_read)} linhas/s', 'text'),
            ('gravando', f'{words.number(db.rows_written, 1)} linhas/s', 'text'),
            ('na memória', f'{words.number(db.cache_hits, 1)}%', 'good' if db.cache_hits >= 95 else 'warn'),
        ], 12)
        canvas.graph(left, top + 5, inner, 2, db.operations.columns(inner), 'accent', least=5)
        canvas.put(left, top + 7, 'maiores tabelas', 'faint', inner - 32)
        for name, offset in (('linhas', 32), ('tamanho', 22), ('mudanças', 11)):
            canvas.put(left + inner - offset, top + 7, name, 'faint', 10 if offset != 11 else 11, 'right')
        for index, table in enumerate(status['tables'][: max(0, height - 9)]):
            y = top + 8 + index
            changes = table['inserted'] + table['updated'] + table['deleted']
            canvas.put(left, y, table['name'], 'text', inner - 33)
            canvas.put(left + inner - 32, y, words.number(table['rows']), 'text', 10, 'right')
            canvas.put(left + inner - 22, y, words.size(table['size']), 'text', 10, 'right')
            canvas.put(left + inner - 11, y, words.number(changes), 'text' if changes else 'faint', 11, 'right')

    def _database_list(self, canvas, x, top, width, height, databases):
        canvas.box(x, top, width, height, 'BANCOS DE DADOS', 'abra a aplicação para ver as tabelas')
        canvas.put(x + 2, top + 1, 'aplicação', 'faint')
        for index, db in enumerate(databases[: (height - 3) // 2]):
            y, app = top + 1 + index * 3, self.apps.find(db.app)
            canvas.put(x + 2, y, app.name if app else db.app, 'strong', width - 4)
            stat = db.status['stat']
            text = (f'{words.size(db.status["size"])}   {stat["numbackends"]} conexões   '
                    f'{words.number(db.operations.last, 1)} operações/s   {words.number(db.cache_hits, 1)}% na memória')
            canvas.put(x + 2, y + 1, text, 'text', width - 4)

    def _login(self, canvas, x, top, width, height, app):
        realms = [realm for key, items in self.databases.realms.items() if app in (None, key) for realm in items]
        canvas.box(x, top, width, height, 'LOGIN POR REALM', 'entradas em 24 h')
        columns = (('usuários', 'users'), ('2 etapas', 'mfa'), ('clients', 'clients'), ('sessões', 'sessions'),
                   ('entradas', 'entered'), ('falhas', 'failed'))
        size = 9
        shown = columns[: max(1, (width - 4 - 14) // size)]
        name = width - 4 - size * len(shown)
        canvas.put(x + 2, top + 1, 'realm', 'faint', name)
        for index, (title, _) in enumerate(shown):
            canvas.put(x + 2 + name + index * size, top + 1, title, 'faint', size, 'right')
        rows = realms[: height - 3]
        for index, realm in enumerate(rows):
            y = top + 2 + index
            canvas.put(x + 2, y, realm['name'], 'strong', name - 1)
            for column, (_, field) in enumerate(shown):
                value = realm[field]
                style = 'faint' if not value else 'warn' if field == 'failed' else 'text'
                canvas.put(x + 2 + name + column * size, y, words.number(value), style, size, 'right')
        y = top + 3 + len(rows)
        sessions = [item for key, items in self.databases.sessions.items() if app in (None, key) for item in items]
        locked = [realm for realm in realms if realm['locked']]
        for realm in locked[: max(0, top + height - 1 - y)]:
            text = words.plural(realm['locked'], 'conta bloqueada', 'contas bloqueadas')
            canvas.put(x + 2, y, f'● {realm["name"]}: {text} por errar a senha', 'warn', width - 4)
            y += 1
        if y >= top + height - 2:
            return
        canvas.put(x + 2, y, 'conectados agora', 'faint')
        canvas.put(x + width - 14, y, 'último uso', 'faint', 12, 'right')
        for index, session in enumerate(sessions[: top + height - 2 - y]):
            row = y + 1 + index
            left = canvas.put(x + 2, row, f'{session["user"]} ', 'strong')
            address = self.server.devices.get(session['address'], session['address'] or '')
            canvas.put(left, row, f'{session["realm"]}   {address}   {words.device(session["agent"])}', 'text', x + width - 15 - left)
            canvas.put(x + width - 14, row, words.ago(session['seen']), 'faint', 12, 'right')
        if not sessions:
            canvas.put(x + 2, y + 1, 'ninguém', 'faint')

    def _visible(self, items, height):
        self.scroll = max(0, min(self.scroll, max(0, len(items) - height)))
        return items[self.scroll: self.scroll + height]

    def _live(self, canvas, x, top, width, height, app):
        summary = self.traffic.summary(app)
        canvas.box(x, top, width, height, 'ACESSOS AO VIVO', f'{words.plural(summary.minute, "acesso", "acessos")} no último minuto')
        rows = self.traffic.live(app, 400)
        if not rows:
            text = 'Nenhum acesso nas últimas 24 h.' if self.traffic.watching else 'Esperando o primeiro acesso.'
            canvas.put(x + 2, top + 1, text, 'faint', width - 4)
            return
        device = 16 if width >= 90 else 0
        part = 10 if width >= 100 else 0
        owner = self._owner_width(app)
        path = width - 4 - 10 - 8 - 5 - 9 - part - device - owner
        for index, (item, amount) in enumerate(self._visible(rows, height - 2)):
            y, left = top + 1 + index, x + 2
            left = canvas.put(left, y, time.strftime('%H:%M:%S', time.localtime(item.at)), 'faint', 10)
            left = canvas.put(left, y, item.method, METHODS.get(item.method, 'text'), 8)
            left = canvas.put(left, y, item.status, status_style(item.status), 5)
            left = canvas.put(left, y, self._names.get(item.app, ''), 'accent', owner)
            end = canvas.put(left, y, item.path, 'text', min(len(item.path), path - (6 if amount > 1 else 1)))
            if amount > 1:
                canvas.put(end + 1, y, f'×{amount}', 'accent')
            left = canvas.put(left + path, y, words.milliseconds(item.ms), time_style(item.ms), 8, 'right') + 1
            left = canvas.put(left + 1, y, item.part, 'faint', max(0, part - 1)) if part else left
            if device:
                canvas.put(left, y, item.who, 'faint', device - 1)

    def _timeline(self, canvas, x, top, width, height, app):
        canvas.box(x, top, width, height, 'LINHA DO TEMPO', 'entradas, mudanças e versões')
        events = self.feed.list(app)
        if not events:
            canvas.put(x + 2, top + 1, 'Nada aconteceu nos últimos dias.', 'faint', width - 4)
            return
        many = app is None and len(self.apps.all) > 1
        rows, day = [], None
        for event in events:
            if words.day(event.at) != day:
                day = words.day(event.at)
                rows.append(day)
            rows.append(event)
        actor = min(16, max(len(event.actor) for event in events) + 2)
        names = self._names
        for index, event in enumerate(self._visible(rows, height - 2)):
            y, left = top + 1 + index, x + 2
            if isinstance(event, str):
                canvas.put(left, y, event, 'accent')
                continue
            place = names.get(event.app, event.app) if many else event.place
            left = canvas.put(left, y, time.strftime('%H:%M', time.localtime(event.at)), 'faint') + 2
            left = canvas.put(left, y, '●', 'faint' if event.level == 'text' else event.level) + 1
            left = canvas.put(left, y, event.actor, 'strong', actor)
            room = x + width - 2 - left - (len(place) + 2 if place else 0)
            text = event.text + (f' ({event.count}×)' if event.count > 1 else '')
            canvas.put(left, y, text, 'text' if event.level == 'good' else event.level, room)
            canvas.put(x + width - 2 - len(place), y, place, 'faint')

    def _log(self, canvas, x, top, width, height, service):
        everything = list(self.log.lines) if self.log and self.log.container == service.container else []
        shown = [line for line in reversed(everything) if self.routine or not line.routine]
        hidden = len(everything) - len(shown)
        note = words.plural(hidden, 'linha de rotina escondida', 'linhas de rotina escondidas') if hidden else ''
        canvas.box(x, top, width, height, f'REGISTRO: {service.label}', note)
        if not shown:
            canvas.put(x + 2, top + 1, 'Nada fora da rotina.', 'good')
            return
        for index, line in enumerate(self._visible(shown, height - 2)):
            canvas.put(x + 2, top + 1 + index, time.strftime('%d/%m %H:%M:%S', time.localtime(line.at)), 'faint')
            canvas.put(x + 18, top + 1 + index, line.text, line.level, width - 20)
