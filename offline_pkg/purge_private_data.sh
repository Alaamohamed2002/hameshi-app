#!/bin/bash
# Remove her private data from the public repo: working tree, index, and history.
set -e
cd /workspace/hameshi

PRIV=/workspace/_private-her-notes-25dec
mkdir -p "$PRIV"

FILES=(
  "backups/her-notes-2026-12-24.json"
  "db.backup-root-20261224-1804.sqlite3"
  "db.backup-v2-1421.sqlite3"
  "db.backup-v2.sqlite3"
  "db.pre-fav.sqlite3"
)

echo "=== 1. safety copy of the repo (mirror) before rewriting"
rm -rf /tmp/repo-mirror-before
git clone --mirror . /tmp/repo-mirror-before >/dev/null 2>&1 && echo "mirror saved at /tmp/repo-mirror-before"

echo "=== 2. move her data out of the repo (kept privately, not in git)"
for f in "${FILES[@]}"; do
  if [ -f "$f" ]; then
    mkdir -p "$PRIV/$(dirname "$f")"
    mv "$f" "$PRIV/$f"
    echo "moved $f -> $PRIV/$f"
  fi
done
rmdir backups 2>/dev/null || true

echo "=== 3. .gitignore"
python3 - <<'PY'
p = '/workspace/hameshi/.gitignore'
lines = open(p).read().splitlines()
add = ['*.sqlite3', '*.sqlite3-journal', 'db.*', 'db.backup*', 'backups/', 'her-notes-*.json']
for a in add:
    if a not in lines:
        lines.append(a)
open(p, 'w').write('\n'.join(lines) + '\n')
print('\n'.join(lines))
PY

echo "=== 4. rewrite history, dropping those paths everywhere"
FILTER="git rm -r --cached --ignore-unmatch"
for f in "${FILES[@]}"; do FILTER="$FILTER '$f'"; done
FILTER_BRANCH_SQUELCH_WARNING=1 git filter-branch --force --index-filter "$FILTER" \
  --prune-empty --tag-name-filter cat -- --all 2>&1 | tail -5

echo "=== 5. drop the old refs and objects"
git for-each-ref --format='%(refname)' refs/original/ | while read -r r; do git update-ref -d "$r"; done
git reflog expire --expire=now --all
git gc --prune=now --aggressive >/dev/null 2>&1
echo "gc done"

echo "=== 6. verify locally that no commit contains them"
git rev-list --objects --all | grep -E "sqlite3|her-notes-.*\.json|backups/" || echo "LOCAL: clean - no matching paths in any commit"
