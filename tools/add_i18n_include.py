# -*- coding: utf-8 -*-
"""Put the language dictionary and T() on every page of the new build."""
import re

FILES = ['templates/new/home.html', 'templates/new/notes.html',
         'templates/new/workspaces.html', 'templates/new/settings.html',
         'templates/new/editor.html', 'templates/new/editor_denied.html']

for p in FILES:
    s = open(p, encoding='utf-8').read()
    if 'hameshi-strings' not in s:
        s = s.replace('<body>', '<body>\n{{ HT|json_script:"hameshi-strings" }}', 1)
    if 'new-i18n.js' not in s:
        m = re.search(r'<script src="/JS/', s)
        assert m, p
        s = s[:m.start()] + '<script src="/JS/new-i18n.js?v={{ av }}" defer></script>\n' + s[m.start():]
    open(p, 'w', encoding='utf-8').write(s)
    print('ok', p)
