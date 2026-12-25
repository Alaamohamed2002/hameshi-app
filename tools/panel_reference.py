p = 'templates/new/editor.html'
s = open(p, encoding='utf-8').read()

# 1) laptop: the panel is docked open from the start, like her reference.
#    phone: it stays closed (it is off-canvas until opened there).
old = '<main class="stage nopanel" id="stage">'
new = '<main class="stage" id="stage">'
assert old in s
s = s.replace(old, new)

# 2) the size value is plain text on the right, no chevron, like the image
old = ('<button type="button" class="szv fontpick sizepick" id="sizeVal" aria-haspopup="listbox" '
       'aria-expanded="false"><span class="fname">16px</span><svg class="fchev" viewBox="0 0 24 24" '
       'fill="none" aria-hidden="true"><path d="m7 10 5 5 5-5" stroke="currentColor" stroke-width="1.9" '
       'stroke-linecap="round" stroke-linejoin="round"/></svg></button>')
new = ('<button type="button" class="szv" id="sizeVal" aria-haspopup="listbox" aria-expanded="false">'
       '<span class="fname">16px</span></button>')
assert old in s
s = s.replace(old, new)

# 3) her reference ends at View Mode: no settings link at the bottom of the panel
old = """    <div class="pset">
      <a class="pslink" href="/new/settings/">
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="3.2" stroke="currentColor" stroke-width="1.8"/><path d="M12 3v2.4M12 18.6V21M3 12h2.4M18.6 12H21M5.6 5.6l1.7 1.7M16.7 16.7l1.7 1.7M18.4 5.6l-1.7 1.7M7.3 16.7l-1.7 1.7" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>
        <span>الإعدادات</span>
      </a>
    </div>
"""
assert old in s
s = s.replace(old, '')

# 4) narrower than the reference so the paper keeps most of the width
old = """.panel{width:272px;flex:none;background:#fffdf9;border:1px solid #eeddc4;border-radius:16px;
  box-shadow:0 14px 34px #8a5c2e12;padding:16px 18px 20px;overflow:auto}"""
new = """.panel{width:264px;flex:none;background:#fffdf9;border:1px solid #eeddc4;border-radius:16px;
  box-shadow:0 14px 34px #8a5c2e12;padding:18px 20px 22px;overflow:auto}
@media (max-width:1180px){.stage:not(.nopanel) .panel{width:236px;padding:16px 16px 20px}}"""
assert old in s
s = s.replace(old, new)

# 5) the spacing between sections, closer to the image
s = s.replace('.pset{margin-bottom:16px}', '.pset{margin-bottom:19px}', 1)
s = s.replace('.plab{display:block;font-size:12px;font-weight:700;color:#3a2a1e;margin-bottom:8px}',
              '.plab{display:block;font-size:12.5px;font-weight:700;color:#3a2a1e;margin-bottom:9px}', 1)
s = s.replace('.prow .szv{font-size:12.5px;font-weight:700;color:#3a2a1e;min-width:38px;text-align:right;flex:none}',
              '.prow .szv{font-size:12.5px;font-weight:700;color:#3a2a1e;min-width:38px;text-align:right;flex:none;'
              'background:none;border:0;padding:0;cursor:pointer}', 1)
open(p, 'w', encoding='utf-8').write(s)
print('ok')
