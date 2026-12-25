# -*- coding: utf-8 -*-
"""Starts the Hameshi server.

Windows' embeddable Python reads a `python312._pth` file, which switches Python
into isolated mode: the script's own folder is not added to the import path and
PYTHONPATH is ignored. So running `manage.py` straight from the runtime cannot
import the `hameshi` package. This file puts the app folder on the path itself,
then hands over to manage.py.

Output goes to the console AND to logs\\server-<stamp>.txt, so a crash can be
read from the launcher window or from the log afterwards.
"""
import os
import sys
import datetime

APP = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(APP)
if APP not in sys.path:
    sys.path.insert(0, APP)

LOGDIR = os.path.join(BASE, 'logs')
try:
    os.makedirs(LOGDIR, exist_ok=True)
except Exception:
    pass

LOG_PATH = os.environ.get('HAMESHI_SERVER_LOG') or os.path.join(
    LOGDIR, 'server-%s.txt' % datetime.datetime.now().strftime('%Y%m%d-%H%M%S'))


class Tee(object):
    def __init__(self, *streams):
        self.streams = streams

    def write(self, data):
        for s in self.streams:
            try:
                s.write(data)
                s.flush()
            except Exception:
                pass
        return len(data)

    def flush(self):
        for s in self.streams:
            try:
                s.flush()
            except Exception:
                pass

    def isatty(self):
        return False


def _stdout_is_file():
    try:
        import stat as _stat
        st = os.fstat(sys.__stdout__.fileno())
        return _stat.S_ISREG(st.st_mode)
    except Exception:
        return False


def main():
    fh = None
    # If stdout already goes to a file (the launcher redirects it on POSIX),
    # do not open a second handle on the same file - that would double every line.
    if not _stdout_is_file():
        try:
            fh = open(LOG_PATH, 'a', encoding='utf-8', errors='replace')
        except Exception:
            fh = None
    if fh is not None:
        sys.stdout = Tee(sys.__stdout__, fh)
        sys.stderr = Tee(sys.__stderr__, fh)
    print('--- Hameshi server %s ---' % datetime.datetime.now().strftime('%Y-%m-%d %H:%M:%S'))
    print('python: %s' % sys.version.replace('\n', ' '))
    print('exe: %s' % sys.executable)
    print('app: %s' % APP)
    print('log: %s' % LOG_PATH)
    sys.stdout.flush()

    args = sys.argv[1:]
    if not args:
        args = ['runserver', '127.0.0.1:8765', '--noreload']

    os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'hameshi.settings')
    try:
        from django.core.management import execute_from_command_line
    except Exception:
        import traceback
        traceback.print_exc()
        print('')
        print('HAMESHI: Django could not be imported from the bundled runtime.')
        return 3
    try:
        execute_from_command_line(['manage.py'] + args)
    except SystemExit as e:
        code = e.code if isinstance(e.code, int) else (0 if e.code is None else 1)
        print('HAMESHI: server stopped with exit code %s' % code)
        return code
    except Exception:
        import traceback
        traceback.print_exc()
        return 4
    return 0


if __name__ == '__main__':
    sys.exit(main())
