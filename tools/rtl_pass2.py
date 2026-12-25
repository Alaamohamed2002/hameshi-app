import io

edits = {
    'templates/new/notes.html': [
        ('<span class="ncount">{{ count }} note{{ count|pluralize }}</span>',
         '<span class="ncount">{% if is_ar %}{{ count }} نوتة{% else %}{{ count }} note{{ count|pluralize }}{% endif %}</span>'),
        ('<span class="gcount">{{ count }} note{{ count|pluralize }}</span>',
         '<span class="gcount">{% if is_ar %}{{ count }} نوتة{% else %}{{ count }} note{{ count|pluralize }}{% endif %}</span>'),
    ],
    'templates/new/workspaces.html': [
        ('<span class="ncount">{{ count }} workspace{{ count|pluralize }}</span>',
         '<span class="ncount">{% if is_ar %}{{ count }} مساحة عمل{% else %}{{ count }} workspace{{ count|pluralize }}{% endif %}</span>'),
        ('<span class="wcount">{{ w.count }} note{{ w.count|pluralize }}</span>',
         '<span class="wcount">{% if is_ar %}{{ w.count }} نوتة{% else %}{{ w.count }} note{{ w.count|pluralize }}{% endif %}</span>'),
    ],
    'templates/new/settings.html': [
        ('<span class="sv">{{ note_count }} note{{ note_count|pluralize }}</span>',
         '<span class="sv">{% if is_ar %}{{ note_count }} نوتة{% else %}{{ note_count }} note{{ note_count|pluralize }}{% endif %}</span>'),
    ],
}

for p, pairs in edits.items():
    s = open(p, encoding='utf-8').read()
    for old, new in pairs:
        assert old in s, (p, old[:50])
        s = s.replace(old, new)
    open(p, 'w', encoding='utf-8').write(s)
    print('ok', p)

# the handwritten note in the home illustration: keep it inside its card in Arabic
p = 'web/CSS/new-rtl.css'
s = open(p, encoding='utf-8').read()
s = s.replace('html[dir="rtl"] .art .note{right:auto;left:9px;padding-left:0;padding-right:12px}\n', '')
s += """
/* كارتة الرسمة في الرئيسية: النص العربي أطول من الإنجليزي، فبيتظبط جوه الكارتة */
html[dir="rtl"] .art .note{padding:0 18px;font-size:20px;text-align:center;align-items:center;gap:2px}
html[dir="rtl"] .art .note span{white-space:normal}
@media (max-width:860px){
  html[dir="rtl"] .art .note{padding:0 10px;font-size:13px}
}
"""
open(p, 'w', encoding='utf-8').write(s)
print('rtl ok')
