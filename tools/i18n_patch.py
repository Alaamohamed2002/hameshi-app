# -*- coding: utf-8 -*-
"""Wrap English UI strings in templates/new/*.html with {% t "English" "عربي" %}.

Run from the repo root:  python3 tools/i18n_patch.py [--dry]
Prints every English text node it could not translate, so the dict can grow.
"""
import re
import sys
import glob

sys.path.insert(0, '.')
from notes.i18n_strings import AR

SKIP = {'templates/new/auth.html'}


def split_scripts(s):
    """Yield (is_code, chunk) so <script>/<style> bodies are left alone."""
    out, pos = [], 0
    for m in re.finditer(r'<(script|style)\b.*?</\1>', s, re.S | re.I):
        out.append((False, s[pos:m.start()]))
        out.append((True, m.group(0)))
        pos = m.end()
    out.append((False, s[pos:]))
    return out


TEXT_RE = re.compile(r'>(\s*)([^<>{}%]+?)(\s*)<')
ATTR_RE = re.compile(r'\b(placeholder|title|aria-label)="([^"{}%<>]+)"')


def patch(chunk):
    def t_repl(m):
        lead, text, tail = m.group(1), m.group(2), m.group(3)
        core = text.strip()
        if not core or core not in AR:
            return m.group(0)
        if not re.search(r'[A-Za-z]', core):
            return m.group(0)
        return '>%s{%% t "%s" "%s" %%}%s<' % (lead, core, AR[core], tail)

    def a_repl(m):
        name, val = m.group(1), m.group(2)
        if val in AR and re.search(r'[A-Za-z]', val):
            return '%s="{%% t "%s" "%s" %%}"' % (name, val, AR[val])
        return m.group(0)

    chunk = TEXT_RE.sub(t_repl, chunk)
    chunk = ATTR_RE.sub(a_repl, chunk)
    return chunk


def leftovers(chunk):
    out = []
    for m in TEXT_RE.finditer(chunk):
        core = m.group(2).strip()
        if core and re.search(r'[A-Za-z]{2}', core) and not core.startswith('{%'):
            out.append(core)
    for m in ATTR_RE.finditer(chunk):
        val = m.group(2).strip()
        if val and re.search(r'[A-Za-z]{2}', val):
            out.append('%s="%s"' % (m.group(1), val))
    return out


def main():
    dry = '--dry' in sys.argv
    all_left = {}
    for path in sorted(glob.glob('templates/new/*.html')):
        if path in SKIP:
            continue
        s = open(path, encoding='utf-8').read()
        parts = split_scripts(s)
        new_parts, left = [], []
        for is_code, chunk in parts:
            if is_code:
                new_parts.append(chunk)
                continue
            new_parts.append(patch(chunk))
            left += leftovers(patch(chunk))
        new = ''.join(new_parts)
        if left:
            all_left[path] = left
        if new != s and not dry:
            open(path, 'w', encoding='utf-8').write(new)
        print('%-34s %s' % (path, 'changed' if new != s else 'same'))
    for path, items in all_left.items():
        print('\n-- still English in', path)
        for it in sorted(set(items)):
            print('   ', it)


if __name__ == '__main__':
    main()
