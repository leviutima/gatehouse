import curses
import locale
import os
import signal
import sys
import threading
import time

from apps import Apps
from feed import Feed, LogTail
from screen import View
from server import Server, run


def repeat(seconds, action):
    def loop():
        while True:
            time.sleep(seconds)
            try:
                action()
            except Exception as error:
                failures[action.__qualname__] = repr(error)

    threading.Thread(target=loop, daemon=True).start()


failures = {}


def start():
    server = Server()
    apps = Apps()
    feed = Feed(apps, server)
    server.refresh()
    server.refresh_slow()
    apps.refresh()
    feed.start()
    feed.refresh_audit()
    feed.refresh_numbers()
    repeat(2, server.refresh)
    repeat(4, apps.refresh)
    repeat(3, feed.refresh_audit)
    repeat(20, feed.refresh_numbers)
    repeat(60, server.refresh_slow)
    return View(server, apps, feed)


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
    elif key == ord('i'):
        view.important, view.scroll = not view.important, 0
    elif key == ord('r'):
        view.routine, view.scroll = not view.routine, 0
    elif key == ord('p'):
        view.paused = not view.paused
    return True


def styles():
    curses.start_color()
    curses.use_default_colors()
    for pair, color in enumerate((curses.COLOR_GREEN, curses.COLOR_YELLOW, curses.COLOR_RED, curses.COLOR_CYAN), 1):
        curses.init_pair(pair, color, -1)
    curses.init_pair(5, curses.COLOR_BLACK, curses.COLOR_GREEN)
    curses.init_pair(6, curses.COLOR_WHITE, curses.COLOR_RED)
    curses.init_pair(7, curses.COLOR_BLACK, curses.COLOR_WHITE)
    terminal = run('tmux', 'display-message', '-p', '#{client_termname}').strip() or os.environ.get('TERM')
    dim, plain = (0, curses.A_BOLD) if terminal == 'linux' else (curses.A_DIM, 0)
    return {
        'plain': plain, 'dim': dim, 'strong': curses.A_BOLD, 'heading': curses.color_pair(4) | curses.A_BOLD,
        'good': curses.color_pair(1), 'warn': curses.color_pair(2) | curses.A_BOLD,
        'bad': curses.color_pair(3) | curses.A_BOLD, 'info': curses.color_pair(4), 'app': curses.color_pair(4),
        'title': curses.color_pair(7), 'title_good': curses.color_pair(5), 'title_bad': curses.color_pair(6) | curses.A_BOLD,
        'key': curses.color_pair(7), 'key_text': curses.color_pair(4) | curses.A_BOLD,
        'tab': dim, 'tab_on': curses.color_pair(7),
    }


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
            frame = view.render(width, height)
        window.erase()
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
        if key != -1:
            if not press(view, key):
                return
            frame = None


def snapshot(view, width, height, keys):
    time.sleep(3)
    for key in keys:
        press(view, curses.KEY_RIGHT if key == '>' else ord(key))
    follow_log(view)
    time.sleep(2)
    for line in view.render(width, height):
        print(''.join(text for text, _ in line)[:width].rstrip())
    for name, error in failures.items():
        print(f'{name}: {error}', file=sys.stderr)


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
