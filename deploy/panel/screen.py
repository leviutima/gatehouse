import time

import words

DISK_LIMIT = MEMORY_LIMIT = 90
BACKUP_LIMIT = 36 * 3600


def fit(text, width):
    text = str(text)
    if width <= 0:
        return ''
    return text[: width - 1] + '…' if len(text) > width else text.ljust(width)


def clock(at):
    moment = time.localtime(at)
    today = time.localtime()
    same_day = (moment.tm_year, moment.tm_yday) == (today.tm_year, today.tm_yday)
    return time.strftime('%H:%M:%S' if same_day else '%d/%m %H:%M', moment)


def bar(percent, width=12):
    filled = min(width, round(width * percent / 100))
    return '█' * filled + '░' * (width - filled)


def level_of(percent, limit):
    return 'bad' if percent >= limit else 'warn' if percent >= limit - 15 else 'good'


class View:
    def __init__(self, server, apps, feed):
        self.server = server
        self.apps = apps
        self.feed = feed
        self.app_key = None
        self.tab = 0
        self.important = False
        self.routine = False
        self.scroll = 0
        self.paused = False
        self.log = None

    @property
    def app(self):
        return self.apps.find(self.app_key) if self.app_key else None

    @property
    def tabs(self):
        return [None, *(s for s in self.app.services if s.running or s.state[0] == 'bad')] if self.app else [None]

    def problems(self):
        found = []
        if not self.apps.docker_ok:
            found.append('O Docker não está respondendo: nenhuma aplicação pode ser vista daqui.')
        for app in self.apps.all:
            level, state = app.state
            if level != 'bad':
                continue
            parts = ', '.join(f'{s.label}: {s.state[1]}' for s in app.services if s.state[0] == 'bad')
            found.append(f'{app.name} está {state}. {parts}')
        for app in self.apps.all:
            errors = self.feed.traffic(app.key)[1]
            if errors:
                found.append(f'{app.name} teve {words.plural(errors, "erro", "erros")} na última hora.')
        server = self.server
        if server.disk_percent >= DISK_LIMIT:
            found.append(f'O disco está {server.disk_percent:.0f}% cheio.')
        if server.memory_total and 100 * server.memory_used / server.memory_total >= MEMORY_LIMIT:
            found.append('A memória do servidor está no fim.')
        if not server.backup_ok:
            found.append('O último backup falhou.')
        elif server.last_backup and time.time() - server.last_backup > BACKUP_LIMIT:
            found.append(f'O último backup foi {words.ago(server.last_backup)}.')
        return found

    def render(self, width, height):
        body = self._app_screen(width, height - 2) if self.app else self._home(width, height - 2)
        lines = [self._title(width), *body]
        lines = lines[: height - 1] + [[]] * (height - 1 - len(lines))
        return [*lines, self._keys(width)]

    def _title(self, width):
        problems = self.problems()
        left = f' SERVIDOR   {time.strftime("%d/%m/%Y  %H:%M:%S")}   ligado há {words.duration(self.server.uptime)}'
        right = f'{words.plural(len(problems), "problema", "problemas")} ' if problems else 'Tudo funcionando '
        if self.paused:
            right = f'PAUSADO   {right}'
        return [(fit(left, width - len(right)), 'title'), (right, 'title_bad' if problems else 'title_good')]

    def _keys(self, width):
        app = self.app
        keys = [('0', 'início'), ('←→', 'trocar de aba')] if app else [('1-9', 'abrir aplicação')]
        if app and self.tab:
            keys.append(('r', 'esconder a rotina' if self.routine else 'mostrar tudo'))
        else:
            keys.append(('i', 'mostrar tudo' if self.important else 'só o importante'))
        keys += [('↑↓', 'rolar'), ('p', 'continuar' if self.paused else 'pausar'), ('q', 'sair')]
        line = []
        used = 0
        for key, label in keys:
            used += len(key) + len(label) + 4
            if used > width:
                break
            line += [(f' {key} ', 'key'), (f'{label}  ', 'dim')]
        return line

    def _home(self, width, height):
        server = self.server
        memory = 100 * server.memory_used / server.memory_total if server.memory_total else 0
        lines = [
            [],
            [
                (' Processador ', 'dim'), (bar(server.cpu), level_of(server.cpu, 90)), (f' {server.cpu:3.0f}%', 'plain'),
                ('    Memória ', 'dim'), (bar(memory), level_of(memory, MEMORY_LIMIT)),
                (f' {words.size(server.memory_used)} de {words.size(server.memory_total)}', 'plain'),
                ('    Disco ', 'dim'), (bar(server.disk_percent), level_of(server.disk_percent, DISK_LIMIT)),
                (f' {server.disk_percent:.0f}%', 'plain'),
                ('    Backup ', 'dim'), (words.ago(server.last_backup), 'plain'),
            ],
            [],
        ]
        problems = self.problems()
        if problems:
            lines += [[(f' ● {problem}', 'bad')] for problem in problems] + [[]]
        lines += [[(' APLICAÇÕES', 'heading')], [(
            f' {"":4}{fit("nome", 22)}{fit("situação", 18)}{fit("versão", 10)}{fit("no ar há", 11)}'
            f'{fit("acessos/min", 13)}{fit("erros (1 h)", 13)}{"memória":>8}', 'dim')]]
        for index, app in enumerate(self.apps.all, 1):
            level, state = app.state
            minute, errors = self.feed.traffic(app.key)
            lines.append([
                (f' {index if index < 10 else " ":<4}', 'key_text'), (fit(app.name, 22), 'strong'),
                (fit(f'● {state}', 18), level), (fit(app.version or '-', 10), 'plain'),
                (fit(words.duration(time.time() - app.started) if app.started else '-', 11), 'plain'),
                (fit(minute if self.feed.watching_requests else '-', 13), 'plain'),
                (fit(errors if self.feed.watching_requests else '-', 13), 'bad' if errors else 'plain'),
                (f'{words.size(app.memory):>8}', 'plain'),
            ])
        if not self.apps.all:
            lines.append([(' Nenhuma aplicação instalada.', 'dim')])
        title = ' O QUE ESTÁ ACONTECENDO'
        note = '   só o importante' if self.important else '   mais novo em cima'
        lines += [[], [(title, 'heading'), (note, 'dim')]]
        return lines + self._events(width, height - len(lines), None)

    def _events(self, width, height, app):
        events = self.feed.list(app, self.important)
        if not events:
            return [[(' Nada aconteceu ainda.', 'dim')]]
        self.scroll = max(0, min(self.scroll, len(events) - height))
        names = {item.key: item.name for item in self.apps.all}
        show_app = app is None
        fixed = 15 + (14 if show_app else 0)
        who_width = 16 if width >= 90 else 0
        detail_width = max(0, min(80, width - fixed - who_width - 72))
        text_width = width - fixed - who_width - detail_width
        lines = []
        for event in events[self.scroll: self.scroll + height]:
            text = event.text + (f'  (×{event.count})' if event.count > 1 else '')
            line = [(f' {clock(event.at):<12}', 'dim')]
            if show_app:
                line.append((fit(names.get(event.app, event.app or 'Servidor'), 13) + ' ', 'app'))
            line += [
                ('● ', 'dim' if event.level == 'plain' else event.level),
                (fit(text, text_width - 1) + ' ', 'plain' if event.level in ('plain', 'info', 'good') else event.level),
                (fit(event.who, who_width), 'dim'), (fit(event.detail, detail_width), 'dim'),
            ]
            lines.append(line)
        return lines

    def _app_screen(self, width, height):
        app = self.app
        level, state = app.state
        minute, errors = self.feed.traffic(app.key)
        lines = [
            [],
            [(f' {app.name.upper()}   ', 'heading'), (f'● {state}', level),
             (f'   versão {app.version}' if app.version else '', 'plain'),
             (f'   no ar há {words.duration(time.time() - app.started)}' if app.started else '', 'plain'),
             (f'   {words.plural(minute, "acesso", "acessos")} no último minuto' if self.feed.watching_requests else '', 'plain'),
             (f'   {words.plural(errors, "erro", "erros")} na última hora' if errors else '', 'bad')],
        ]
        for part, address in app.addresses:
            lines.append([(f' {part}: ', 'dim'), (address, 'plain')])
        numbers = self.feed.numbers.get(app.key)
        if numbers:
            lines.append([(' Agora: ', 'dim'), (', '.join([
                words.plural(numbers['realms'], 'realm', 'realms'),
                words.plural(numbers['users'], 'usuário', 'usuários'),
                words.plural(numbers['clients'], 'aplicação ligada', 'aplicações ligadas') + ' ao login',
                words.plural(numbers['sessions'], 'sessão aberta', 'sessões abertas'),
                f'banco com {words.size(numbers["size"])}',
            ]), 'plain')])
            if numbers['locked']:
                locked = words.plural(numbers['locked'], 'usuário bloqueado', 'usuários bloqueados')
                lines.append([(f' ● {locked} por errar a senha', 'warn')])
        lines += [[], [(' PARTES', 'heading')]]
        for service in app.services:
            level, state = service.state
            line = [(f' {fit(service.label, 26)}', 'plain' if service.running else 'dim'), (fit(f'● {state}', 28), level)]
            if service.running:
                line.append((f'há {fit(words.duration(time.time() - service.started), 9)}{words.size(service.memory):>8}{service.cpu:6.0f}% do processador', 'dim'))
            lines.append(line)
        self.tab = min(self.tab, len(self.tabs) - 1)
        lines += [[], [(' ', 'plain')] + [
            piece for index, service in enumerate(self.tabs)
            for piece in ((f' {service.label if service else "Atividade"} ', 'tab_on' if index == self.tab else 'tab'), (' ', 'plain'))
        ]]
        if self.tab:
            return lines + self._log(width, height - len(lines), self.tabs[self.tab])
        return lines + self._events(width, height - len(lines), app.key)

    def _log(self, width, height, service):
        everything = list(self.log.lines) if self.log and self.log.container == service.container else []
        shown = [line for line in reversed(everything) if self.routine or not line.routine]
        hidden = len(everything) - len(shown)
        lines = []
        if hidden:
            text = words.plural(hidden, 'linha de rotina escondida', 'linhas de rotina escondidas')
            lines.append([(f' {text}, r mostra tudo', 'dim')])
        if not shown:
            return [*lines, [(' Nada fora da rotina.', 'good')]]
        height -= len(lines)
        self.scroll = max(0, min(self.scroll, len(shown) - height))
        for line in shown[self.scroll: self.scroll + height]:
            lines.append([(f' {clock(line.at):<12}', 'dim'), (fit(line.text, width - 13), line.level)])
        return lines
