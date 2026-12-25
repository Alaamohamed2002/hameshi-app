#!/bin/bash
# Builds the laptop zip: one folder with ONE file she double-clicks (Hameshi.cmd).
set -e
NAME="${1:-hameshi-25dec-c8v2}"
SRC=/tmp/offbuild/hameshi-offline-final
STAGE=/tmp/lapstage
OUT=/tmp/Hameshi-Laptop-$NAME.zip
P=/workspace/hameshi/offline_pkg

rm -rf "$STAGE"; mkdir -p "$STAGE"
cp -a "$SRC" "$STAGE/hameshi-offline-final"
cp "$P/launcher.py" "$P/serve.py" "$P/check.py" "$STAGE/hameshi-offline-final/app/"
cp "$P/mklnk.ps1" "$P/cleanup.ps1" "$STAGE/hameshi-offline-final/"
cp "$P/run_hameshi.bat" "$STAGE/Hameshi.cmd"
cp "$P/icon_hameshi.bat" "$STAGE/2 - Put the icon on the desktop.cmd"
cp "$P/check_hameshi.bat" "$STAGE/3 - Check Hameshi.cmd"
cp "$P/README.txt" "$STAGE/README.txt"

python3 - "$STAGE" <<'PY'
import os, sys
stage = sys.argv[1]
for root, dirs, files in os.walk(stage):
    for fn in files:
        if fn.lower().endswith(('.cmd', '.bat', '.ps1', '.txt')):
            p = os.path.join(root, fn)
            t = open(p, 'rb').read().decode('utf-8', 'replace')
            t = t.replace('\r\n', '\n').replace('\n', '\r\n')
            open(p, 'wb').write(t.encode('ascii', 'replace'))
for root, dirs, files in os.walk(stage):
    for d in list(dirs):
        if d == '__pycache__':
            import shutil; shutil.rmtree(os.path.join(root, d), ignore_errors=True); dirs.remove(d)
    for fn in files:
        if fn.endswith('.pyc'):
            os.remove(os.path.join(root, fn))
PY

cd "$STAGE"
rm -f "$OUT"
zip -qr "$OUT" . -x '*.pyc'
ls -lh "$OUT"
echo "built $OUT"
