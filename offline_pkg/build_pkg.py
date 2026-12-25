#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Builds the Windows offline package: hameshi-offline-final/ -> zip.

Run from the workspace box with the repo at /workspace/hameshi.
"""
import os
import re
import shutil
import subprocess
import sys
import zipfile

REPO = '/workspace/hameshi'
OUT = '/tmp/offbuild'
PKG = os.path.join(OUT, 'hameshi-offline-final')
ZIPNAME = sys.argv[1] if len(sys.argv) > 1 else 'hameshi-offline-final.zip'
PY = '/tmp/venv/bin/python'
RUNTIME = os.path.join(PKG, 'runtime')

BATS = [
    ('install.bat', '1 - Install.bat'),
    ('start.bat', '2 - Start Hameshi.bat'),
    ('diagnose.bat', '3 - Diagnose.bat'),
    ('stop.bat', '4 - Stop Hameshi.bat'),
    ('online.bat', '5 - Open the online copy.bat'),
]
EXTRA = ['cleanup.ps1', 'mklnk.ps1', 'mklnk.vbs', 'README.txt']
APPPY = ['launcher.py', 'serve.py', 'check.py']


def sh(cmd, **kw):
    return subprocess.run(cmd, shell=True, check=True, **kw)


def crlf_ascii(path):
    with open(path, 'rb') as f:
        data = f.read()
    text = data.decode('utf-8', 'replace').replace('\r\n', '\n').replace('\n', '\r\n')
    text = text.encode('ascii', 'replace').decode('ascii')
    with open(path, 'wb') as f:
        f.write(text.encode('ascii'))


def main():
    print('== app tree')
    if os.path.isdir(os.path.join(PKG, 'app')):
        shutil.rmtree(os.path.join(PKG, 'app'))
    os.makedirs(os.path.join(PKG, 'app'), exist_ok=True)
    for d in ('data', 'logs'):
        p = os.path.join(PKG, d)
        if os.path.isdir(p):
            shutil.rmtree(p)
        os.makedirs(p, exist_ok=True)

    excludes = ['--exclude=.git', '--exclude=__pycache__', '--exclude=*.sqlite3',
                '--exclude=staticfiles', '--exclude=backups', '--exclude=screenshots',
                '--exclude=offline_pkg', '--exclude=_dmg.out', '--exclude=_dmg.txt',
                '--exclude=_m2.txt', '--exclude=_mig.txt', '--exclude=_o.txt']
    sh('rsync -a %s %s/ %s/' % (' '.join(excludes), REPO, os.path.join(PKG, 'app')))

    print('== app scripts')
    for name in APPPY:
        shutil.copyfile(os.path.join(REPO, 'offline_pkg', name),
                        os.path.join(PKG, 'app', name))

    print('== fresh database')
    db = os.path.join(PKG, 'data', 'hameshi.sqlite3')
    env = dict(os.environ)
    env['HAMESHI_DB_PATH'] = db
    env['PYTHONPATH'] = os.path.join(PKG, 'app')
    subprocess.run([PY, 'manage.py', 'migrate', '--noinput'], cwd=os.path.join(PKG, 'app'),
                   env=env, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.STDOUT)
    shutil.copyfile(db, os.path.join(PKG, 'app', 'blank.sqlite3'))
    os.remove(db)
    # keep the data folder inside the zip (empty folders do not survive zipping)
    with open(os.path.join(PKG, 'data', 'README.txt'), 'w', encoding='ascii', newline='\r\n') as f:
        f.write('Your notes live in this folder, in hameshi.sqlite3.\r\n'
                'Copy that file somewhere safe to back your notes up.\r\n'
                'Copy it back here to restore them.\r\n')

    print('== scripts')
    for src, dst in BATS:
        s = os.path.join(REPO, 'offline_pkg', src)
        d = os.path.join(PKG, dst)
        shutil.copyfile(s, d)
        crlf_ascii(d)
    for name in EXTRA:
        s = os.path.join(REPO, 'offline_pkg', name)
        d = os.path.join(PKG, name)
        shutil.copyfile(s, d)
        if name.endswith(('.ps1', '.vbs', '.txt')):
            crlf_ascii(d)

    print('== python path hint for the embedded runtime')
    pth = os.path.join(RUNTIME, 'python312._pth')
    if os.path.isfile(pth):
        with open(pth, 'r', encoding='utf-8', errors='replace') as f:
            lines = f.read().splitlines()
        if '..\\app' not in [l.strip() for l in lines]:
            lines.insert(0, '..\\app')
            with open(pth, 'w', encoding='ascii', newline='\r\n') as f:
                f.write('\n'.join(lines) + '\n')
            print('   added ..\\app to python312._pth')
    else:
        print('   WARNING: runtime/python312._pth not found')

    print('== clean')
    for root, dirs, files in os.walk(PKG):
        for d in list(dirs):
            if d == '__pycache__':
                shutil.rmtree(os.path.join(root, d), ignore_errors=True)
                dirs.remove(d)
        for fn in files:
            if fn.endswith('.pyc'):
                os.remove(os.path.join(root, fn))

    print('== zip')
    out = os.path.join('/tmp', ZIPNAME)
    if os.path.isfile(out):
        os.remove(out)
    with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED, compresslevel=6) as z:
        for root, dirs, files in os.walk(PKG):
            dirs.sort()
            for fn in sorted(files):
                full = os.path.join(root, fn)
                rel = os.path.relpath(full, PKG)
                z.write(full, os.path.join('hameshi-offline-final', rel))
    print('   %s (%.1f MB)' % (out, os.path.getsize(out) / 1e6))


if __name__ == '__main__':
    main()
