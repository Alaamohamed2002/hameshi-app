# -*- coding: utf-8 -*-
"""Checks that this copy of Hameshi can actually load.

Run by "1 - Install.bat" and by "3 - Diagnose.bat" with the bundled python.
It puts the app folder on the import path itself (Windows' embeddable Python
does not add it), then loads the project and runs Django's own check. If this
passes, the server will start.
"""
import os
import sys
import traceback

APP = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(APP)
if APP not in sys.path:
    sys.path.insert(0, APP)

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'hameshi.settings')
os.environ.setdefault('HAMESHI_DEBUG', '0')
os.environ.setdefault('HAMESHI_OFFLINE', '1')
os.environ.setdefault('HAMESHI_DB_PATH', os.path.join(BASE, 'data', 'hameshi.sqlite3'))
os.environ.setdefault('HAMESHI_SECRET_KEY', 'check-only-not-a-real-key')


def main():
    print('python: %s' % sys.version.replace('\n', ' '))
    print('exe: %s' % sys.executable)
    print('app: %s' % APP)
    try:
        import django
        print('django: %s' % django.get_version())
    except Exception:
        traceback.print_exc()
        print('HAMESHI: django is missing from the bundled runtime')
        return 2
    try:
        django.setup()
    except Exception:
        traceback.print_exc()
        print('HAMESHI: the project could not be loaded')
        return 3
    try:
        from django.core.management import call_command
        call_command('check', verbosity=1)
    except SystemExit as e:
        code = e.code if isinstance(e.code, int) else 1
        print('HAMESHI: django check failed (exit %s)' % code)
        return code or 1
    except Exception:
        traceback.print_exc()
        print('HAMESHI: django check failed')
        return 4
    print('OK: this copy of Hameshi loads and its check passes')
    return 0


if __name__ == '__main__':
    sys.exit(main())
