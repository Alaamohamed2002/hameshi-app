#!/bin/bash
# Builds the single-file Windows installer: Hameshi-Setup-<name>.exe
# = 7-Zip SFX stub + config + 7z payload (the offline package + setup.cmd).
set -e
NAME="${1:-hameshi-25dec-k7m3}"
PKG=/tmp/offbuild/hameshi-offline-final
STAGE=/tmp/sfxstage
STUB=/tmp/sfx/stub.sfx
OUT=/tmp/Hameshi-Setup-$NAME.exe

rm -rf "$STAGE"; mkdir -p "$STAGE"
cp -a "$PKG" "$STAGE/hameshi-offline-final"
cp /workspace/hameshi/offline_pkg/setup.cmd "$STAGE/setup.cmd"
# CRLF + ascii for the batch file
python3 - "$STAGE/setup.cmd" <<'PY'
import sys
p = sys.argv[1]
t = open(p, 'rb').read().decode('utf-8', 'replace').replace('\r\n', '\n').replace('\n', '\r\n')
open(p, 'wb').write(t.encode('ascii', 'replace'))
PY
# drop caches from the payload
find "$STAGE" -name '__pycache__' -type d -prune -exec rm -rf {} + 2>/dev/null || true
find "$STAGE" -name '*.pyc' -delete 2>/dev/null || true

cd "$STAGE"
rm -f payload.7z
7z a -t7z -mx=5 -mmt=on payload.7z hameshi-offline-final setup.cmd >/dev/null

cat > config.txt <<'CFG'
;!@Install@!UTF-8!
Title="Hameshi"
RunProgram="setup.cmd"
;!@InstallEnd@!
CFG

cat "$STUB" config.txt payload.7z > "$OUT"
ls -l "$OUT"
echo "built $OUT"
