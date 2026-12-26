import curses
import json
import locale
import signal
import sys
import threading
import time

from apps import Apps
from database import Databases
from feed import Feed, follow
from logs import LogTail
from screen import View
from server import Server
from traffic import Traffic

failures = {}


def repeat(seconds, action):
    def loop():
        while True:
            time.sleep(seconds)
            try:
                action()
            except Exception as error:
                failures[action.__qualname__] = repr(error)

    threading.Thread(target=loop, daemon=True).start()


def start():
    server = Server()
    apps = Apps()
    traffic = Traffic(apps, server)
    databases = Databases(apps)
    feed = Feed(apps, server)
    server.refresh()
    server.refresh_slow()
    apps.refresh()
    follow(traffic.read, 'journalctl', '-f', '-u', 'caddy', '-g', r'http\.log\.access', '-o', 'cat', '-n', 'all', '--since', '-24h')
    feed.start()
    feed.refresh_audit()
    databases.refresh()
    databases.refresh_realms()
    repeat(2, server.refresh)
    repeat(4, apps.refresh)
    repeat(3, feed.refresh_audit)
    repeat(5, databases.refresh)
    repeat(15, databases.refresh_realms)
    repeat(60, server.refresh_slow)
    return View(server, apps, traffic, databases, feed)


def follow_log(view):
    service = view.tabs[view.tab] if view.app and view.tab < len(view.tabs) else None
    wanted = service.container if service else None
    if view.log and view.log.container != wanted:
        view.log.close()
        view.log = None
    if wanted and not view.log:
        view.log = LogTail(wanted)


def press(view, key):
    if key in (ord('q'), ord('Q')):
        return False
    if ord('0') <= key <= ord('9') or key == 27:
        index = key - ord('1')
        view.app_key = view.apps.all[index].key if 0 <= index < len(view.apps.all) else None
        view.tab = view.scroll = 0
    elif key in (curses.KEY_RIGHT, ord('\t')):
        view.tab, view.scroll = (view.tab + 1) % len(view.tabs), 0
    elif key == curses.KEY_LEFT:
        view.tab, view.scroll = (view.tab - 1) % len(view.tabs), 0
    elif key in (curses.KEY_DOWN, curses.KEY_NPAGE):
        view.scroll += 1 if key == curses.KEY_DOWN else 20
    elif key in (curses.KEY_UP, curses.KEY_PPAGE):
        view.scroll = max(0, view.scroll - (1 if key == curses.KEY_UP else 20))
    elif key == ord('r'):
        view.routine, view.scroll = not view.routine, 0
    elif key == ord('p'):
        view.paused = not view.paused
    return True


def styles():
    curses.start_color()
    curses.use_default_colors()
    rich = curses.COLORS >= 16
    pairs = {}

    def color(number, background=-1):
        attribute = 0
        if not rich and number >= 8:
            number, attribute = number - 8, curses.A_BOLD
        pair = pairs.setdefault((number, background), len(pairs) + 1)
        curses.init_pair(pair, number, background)
        return curses.color_pair(pair) | attribute

    return {
        'text': color(7), 'strong': color(15), 'faint': color(8), 'line': color(8), 'title': color(15),
        'accent': color(12), 'good': color(10), 'warn': color(11), 'bad': color(9), 'cyan': color(14),
        'magenta': color(13), 'selected': color(0, 7),
    }


def draw(view, width, height):
    try:
        return view.render(width, height)
    except Exception as error:
        view.app_key, view.tab = None, 0
        message = f' O painel não conseguiu desenhar esta tela: {error!r}'
        return [[(message[:width].ljust(width), 'bad')], *[[(' ' * width, 'text')]] * (height - 1)]


def interactive(window, view):
    curses.curs_set(0)
    curses.set_escdelay(25)
    window.timeout(500)
    look = styles()
    frame = None
    while True:
        height, width = window.getmaxyx()
        follow_log(view)
        if frame is None or not view.paused:
            frame = draw(view, width, height)
        for row, line in enumerate(frame[:height]):
            column = 0
            for text, style in line:
                room = width - column - (1 if row == height - 1 else 0)
                if room <= 0:
                    break
                window.addnstr(row, column, text, room, look[style])
                column += len(text)
        window.refresh()
        key = window.getch()
        if key == curses.KEY_RESIZE:
            window.erase()
            frame = None
        elif key != -1:
            if not press(view, key):
                return
            frame = None


def snapshot(view, width, height, keys):
    time.sleep(8)
    for key in keys:
        press(view, curses.KEY_RIGHT if key == '>' else ord(key))
    follow_log(view)
    time.sleep(2)
    for line in view.render(width, height):
        print(''.join(text for text, _ in line).rstrip())
    if failures:
        print(json.dumps(failures), file=sys.stderr)


if __name__ == '__main__':
    locale.setlocale(locale.LC_ALL, '')
    for name in (signal.SIGHUP, signal.SIGTERM):
        signal.signal(name, lambda *_: sys.exit(0))
    panel = start()
    if len(sys.argv) >= 4 and sys.argv[1] == '--print':
        snapshot(panel, int(sys.argv[2]), int(sys.argv[3]), sys.argv[4] if len(sys.argv) > 4 else '')
    else:
        try:
            curses.wrapper(interactive, panel)
        except KeyboardInterrupt:
            pass
