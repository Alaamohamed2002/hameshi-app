# -*- coding: utf-8 -*-
"""Hameshi launcher for the offline package (Windows).

Starts the bundled server, waits for it to answer, then opens the Hameshi
window. Every step is printed in the window it runs in and written to
logs\\start-<stamp>.txt, and the server's own output goes to
logs\\server-<stamp>.txt, so a failure explains itself.

Modes:
  (no flag)        start Hameshi and open its window
  --no-browser     start the server only
  --doctor         print every check, change nothing
  --stop           stop any leftover Hameshi server
  --port=N         use this port (default: first free from 8765)
"""
import datetime
import glob
import os
import socket
import subprocess
import sys
import time
import urllib.error
import urllib.request

APP = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(APP)
LOGDIR = os.path.join(BASE, 'logs')
DATADIR = os.path.join(BASE, 'data')
PORT_FROM = 8765
PORT_TO = 8799
IS_WIN = (os.name == 'nt')
OK_CODES = (200, 301, 302, 303, 307, 308, 401, 403)

_logfile = None
_logpath = ''
_quiet = False


def stamp():
    return datetime.datetime.now().strftime('%Y%m%d-%H%M%S')


def log(msg=''):
    line = str(msg)
    if not _quiet:
        try:
            print(line)
            sys.stdout.flush()
        except Exception:
            pass
    if _logfile is not None:
        try:
            _logfile.write(line + '\n')
            _logfile.flush()
        except Exception:
            pass


def notify(title, text):
    """Show a Windows message box - used when there is no console to print in."""
    if not IS_WIN:
        return
    try:
        import ctypes
        ctypes.windll.user32.MessageBoxW(None, text, title, 0x00000010)
    except Exception:
        pass


def open_log():
    global _logfile, _logpath
    try:
        os.makedirs(LOGDIR, exist_ok=True)
        _logpath = os.path.join(LOGDIR, 'start-%s.txt' % stamp())
        _logfile = open(_logpath, 'a', encoding='utf-8', errors='replace')
    except Exception:
        _logfile = None
        _logpath = ''


def tail(path, lines=20):
    try:
        with open(path, 'r', encoding='utf-8', errors='replace') as f:
            return f.read().splitlines()[-lines:]
    except Exception:
        return []


def runtime_python():
    override = os.environ.get('HAMESHI_RUNTIME_PYTHON')
    if override:
        return override
    return os.path.join(BASE, 'runtime', 'python.exe')


def port_free(port):
    s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    try:
        s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        s.bind(('127.0.0.1', port))
        return True
    except Exception:
        return False
    finally:
        s.close()


def probe(port, timeout=1.5):
    """Ask the port for /new/. Returns (answered, detail)."""
    url = 'http://127.0.0.1:%d/new/' % port
    try:
        r = urllib.request.urlopen(url, timeout=timeout)
        return (r.status in OK_CODES, 'HTTP %s' % r.status)
    except urllib.error.HTTPError as e:
        return (e.code in OK_CODES, 'HTTP %s' % e.code)
    except Exception as e:
        return (False, '%s: %s' % (type(e).__name__, e))


def answers(port, timeout=1.5):
    return probe(port, timeout)[0]


def first_free_port():
    for p in range(PORT_FROM, PORT_TO + 1):
        if port_free(p):
            return p
    return None


def ensure_db():
    os.makedirs(DATADIR, exist_ok=True)
    db = os.path.join(DATADIR, 'hameshi.sqlite3')
    blank = os.path.join(APP, 'blank.sqlite3')
    if not os.path.isfile(db) and os.path.isfile(blank):
        import shutil
        try:
            shutil.copyfile(blank, db)
            log('  database created: %s' % db)
        except Exception as e:
            log('  WARNING: could not copy blank.sqlite3: %s' % e)
    return db


def secret_key():
    path = os.path.join(DATADIR, 'secret.txt')
    try:
        if os.path.isfile(path):
            with open(path, 'r', encoding='utf-8') as f:
                key = f.read().strip()
            if key:
                return key
    except Exception:
        pass
    import binascii
    key = binascii.hexlify(os.urandom(32)).decode('ascii')
    try:
        with open(path, 'w', encoding='utf-8') as f:
            f.write(key)
    except Exception:
        pass
    return key


def cleanup(port=None):
    script = os.path.join(BASE, 'cleanup.ps1')
    if not IS_WIN or not os.path.isfile(script):
        log('  cleanup: skipped (not Windows, or cleanup.ps1 missing)')
        return
    cmd = ['powershell', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', script, '-Dir', BASE]
    if port:
        cmd += ['-Port', str(port)]
    try:
        out = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=45)
        text = out.stdout.decode('utf-8', 'replace').strip()
        if text:
            for line in text.splitlines():
                log('  ' + line)
        else:
            log('  cleanup: nothing to stop')
    except Exception as e:
        log('  cleanup could not run: %s' % e)


def server_env(db, server_log):
    env = dict(os.environ)
    env.update({
        'HAMESHI_DB_PATH': db,
        'HAMESHI_SECRET_KEY': secret_key(),
        'HAMESHI_DEBUG': '0',
        'HAMESHI_OFFLINE': '1',
        'HAMESHI_ALLOWED_HOSTS': '127.0.0.1,localhost',
        'HAMESHI_SECURE_COOKIES': '0',
        'HAMESHI_SERVER_LOG': server_log,
        'PYTHONIOENCODING': 'utf-8',
        'PYTHONUTF8': '1',
    })
    return env


def start_server(port, server_log):
    py = runtime_python()
    serve = os.path.join(APP, 'serve.py')
    cmd = [py, serve, 'runserver', '127.0.0.1:%d' % port, '--noreload']
    log('  interpreter: %s (%s)' % (py, 'found' if os.path.isfile(py) else 'MISSING'))
    log('  command: %s' % ' '.join(cmd))
    log('  working folder: %s' % APP)
    if not os.path.isfile(py):
        log('  the bundled python is missing - the runtime folder did not come with the package')
        return None
    if not os.path.isfile(serve):
        log('  app\\serve.py is missing')
        return None
    kwargs = {}
    if IS_WIN:
        # quiet mode (the desktop icon) keeps the server out of sight;
        # the console version keeps its own window so its output is visible.
        kwargs['creationflags'] = 0x08000000 if _quiet else 0x00000010
    else:
        kwargs['start_new_session'] = True
        # POSIX (our own testing only): keep the server's output in its log file.
        try:
            fh = open(server_log, 'a', encoding='utf-8', errors='replace')
            kwargs['stdout'] = fh
            kwargs['stderr'] = subprocess.STDOUT
        except Exception:
            pass
    try:
        proc = subprocess.Popen(cmd, cwd=APP, env=server_env(ensure_db(), server_log), **kwargs)
    except Exception as e:
        log('  python could not be launched at all: %s: %s' % (type(e).__name__, e))
        return None
    log('  server started, process id %s' % proc.pid)
    return proc


def wait_ready(port, proc, seconds=60):
    url = 'http://127.0.0.1:%d/new/' % port
    tries = 0
    last = 'no attempt yet'
    end = time.time() + seconds
    while time.time() < end:
        if proc is not None and proc.poll() is not None:
            return ('exited', 'the server process ended on its own')
        tries += 1
        ok, detail = probe(port)
        if ok:
            return ('up', 'answered %s after %d tries' % (detail, tries))
        last = detail
        time.sleep(0.6)
    return ('timeout', 'polled %s %d times, last error: %s' % (url, tries, last))


def find_browser():
    cands = []
    for env in ('ProgramFiles(x86)', 'ProgramFiles', 'LocalAppData'):
        root = os.environ.get(env)
        if not root:
            continue
        cands.append(os.path.join(root, 'Microsoft', 'Edge', 'Application', 'msedge.exe'))
        cands.append(os.path.join(root, 'Google', 'Chrome', 'Application', 'chrome.exe'))
    for c in cands:
        if os.path.isfile(c):
            return c
    return None


def open_window(url):
    exe = find_browser()
    if exe:
        try:
            subprocess.Popen([exe, '--app=' + url])
            log('  window: %s' % exe)
            return True
        except Exception as e:
            log('  could not open the app window: %s' % e)
    try:
        import webbrowser
        webbrowser.open(url)
        log('  window: default browser')
        return True
    except Exception as e:
        log('  could not open a browser: %s' % e)
        return False


def latest_server_log():
    files = sorted(glob.glob(os.path.join(LOGDIR, 'server-*.txt')))
    return files[-1] if files else None


def python_version():
    py = runtime_python()
    if not os.path.isfile(py):
        return 'missing'
    try:
        out = subprocess.run([py, '-c', 'import sys;print(sys.version.replace(chr(10)," "))'],
                             stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=60)
        return out.stdout.decode('utf-8', 'replace').strip() or ('exit %s' % out.returncode)
    except Exception as e:
        return 'could not run: %s' % e


def project_check():
    py = runtime_python()
    script = os.path.join(APP, 'check.py')
    if not os.path.isfile(script):
        return (False, 'app\\check.py is missing')
    try:
        out = subprocess.run([py, script], cwd=APP, stdout=subprocess.PIPE,
                             stderr=subprocess.STDOUT, timeout=120,
                             env=server_env(ensure_db(), os.path.join(LOGDIR, 'check.txt')))
        return (out.returncode == 0, out.stdout.decode('utf-8', 'replace').strip())
    except Exception as e:
        return (False, '%s: %s' % (type(e).__name__, e))


def doctor():
    log('Hameshi - diagnosis')
    log('')
    log('folder: %s' % BASE)
    log('launcher python: %s' % sys.version.split()[0])
    log('bundled python: %s' % runtime_python())
    log('bundled python version: %s' % python_version())
    log('app folder: %s (%s)' % (APP, 'ok' if os.path.isfile(os.path.join(APP, 'manage.py')) else 'MISSING manage.py'))
    log('')
    ok, out = project_check()
    log('project check: %s' % ('ok' if ok else 'FAILED'))
    for line in out.splitlines()[-15:]:
        log('  ' + line)
    log('')
    log('data folder: %s' % DATADIR)
    try:
        os.makedirs(DATADIR, exist_ok=True)
        probe_path = os.path.join(DATADIR, 'probe.tmp')
        with open(probe_path, 'w') as f:
            f.write('x')
        os.remove(probe_path)
        log('data writable: yes')
    except Exception as e:
        log('data writable: NO (%s)' % e)
    log('')
    for p in range(PORT_FROM, PORT_FROM + 6):
        if port_free(p):
            log('port %d: free' % p)
        else:
            ok2, detail = probe(p)
            log('port %d: taken (%s)' % (p, detail if ok2 else 'not Hameshi'))
    log('')
    last = latest_server_log()
    if last:
        log('last server log: %s' % last)
        for line in tail(last, 20):
            log('  ' + line)
    else:
        log('no server log yet - the server has never written anything')
    log('')
    log('Send Instinct a photo of this window.')


def main(argv):
    open_log()
    mode = 'start'
    want_port = None
    open_browser = True
    for a in list(argv[1:]):
        if a == '--doctor':
            mode = 'doctor'
        elif a == '--stop':
            mode = 'stop'
        elif a == '--no-browser':
            open_browser = False
        elif a == '--quiet':
            global _quiet
            _quiet = True
        elif a.startswith('--port='):
            try:
                want_port = int(a.split('=', 1)[1])
            except Exception:
                pass

    log('===== Hameshi %s =====' % stamp())
    log('folder: %s' % BASE)
    log('windows: %s' % ('yes' if IS_WIN else 'no'))
    log('')

    if mode == 'doctor':
        doctor()
        return 0

    if mode == 'stop':
        log('Stopping Hameshi...')
        cleanup(want_port)
        log('done.')
        return 0

    log('Checking if Hameshi is already running...')
    candidates = [want_port] if want_port else list(range(PORT_FROM, PORT_TO + 1))
    for p in candidates:
        if answers(p):
            log('  Hameshi is already running on port %d.' % p)
            if open_browser:
                open_window('http://127.0.0.1:%d/new/' % p)
            return 0
    log('  not running.')

    log('Closing old Hameshi processes if any...')
    cleanup(want_port)

    port = want_port if want_port else first_free_port()
    if port is None:
        log('')
        log('Hameshi could not start: every port from %d to %d is taken.' % (PORT_FROM, PORT_TO))
        log('Run "3 - Diagnose.bat" and send the window as a photo.')
        return 1
    if not port_free(port):
        log('  port %d is taken; looking for another one...' % port)
        port = first_free_port()
        if port is None:
            log('  no free port left between %d and %d.' % (PORT_FROM, PORT_TO))
            return 1
    log('  using port %d.' % port)

    server_log = os.path.join(LOGDIR, 'server-%s.txt' % stamp())
    log('Starting Hameshi (a few seconds)...')
    proc = start_server(port, server_log)
    if proc is None:
        log('')
        log('Hameshi did not start: the server could not be launched.')
        log('Run "3 - Diagnose.bat" and send the window as a photo.')
        return 1

    state, detail = wait_ready(port, proc)
    log('  waiting: %s' % detail)

    if state == 'up':
        url = 'http://127.0.0.1:%d/new/' % port
        log('')
        if open_browser:
            open_window(url)
        log('')
        if _quiet:
            log('Hameshi is running in the background, so it opens instantly next time.')
        else:
            log('Hameshi is open. The small window titled "Hameshi server" keeps it')
            log('running - closing that window stops Hameshi.')
        log('Details: %s' % (_logpath or server_log))
        return 0

    code = proc.poll()
    log('')
    log('Hameshi did not start.')
    if state == 'exited':
        log('The server stopped right away (exit code %s).' % code)
    else:
        log('The server was still running but never answered (%s).' % detail)
    lines = tail(server_log, 20)
    log('')
    if lines:
        log('Last lines from the server (%s):' % server_log)
        for line in lines:
            log('  ' + line)
    else:
        log('The server wrote nothing at all (%s).' % server_log)
        log('That usually means python itself never ran.')
    log('')
    log('Send Instinct a photo of this window - it says what went wrong.')
    log('Or run "3 - Diagnose.bat" for the full picture.')
    if _quiet:
        box = ['Hameshi did not start.', '']
        box.append('The server stopped right away (exit code %s).' % code if state == 'exited'
                   else 'The server never answered (%s).' % detail)
        if lines:
            box.append('')
            box.extend(lines[-8:])
        else:
            box.append('')
            box.append('The server wrote nothing at all, which means python never ran.')
        box.append('')
        box.append('The full log is in: %s' % server_log)
        notify('Hameshi did not start', '\n'.join(box))
    return 1


if __name__ == '__main__':
    sys.exit(main(sys.argv))
