# -*- coding: utf-8 -*-
"""Strings the editor's inline script writes after load."""
p = 'templates/new/editor.html'
s = open(p, encoding='utf-8').read()
pairs = [
    ("rows.push(liRow('title', 'Title', h ? h.textContent : ''));",
     "rows.push(liRow('title', T('Title'), h ? h.textContent : ''));"),
    ("rows.push(liRow(tn.toLowerCase(), 'Heading ' + tn[1], el.textContent)); return;",
     "rows.push(liRow(tn.toLowerCase(), T('Heading') + ' ' + tn[1], el.textContent)); return;"),
    ("rows.push(liRow('check', 'To do', el.querySelector('.txt') ? el.querySelector('.txt').textContent : '',",
     "rows.push(liRow('check', T('To do'), el.querySelector('.txt') ? el.querySelector('.txt').textContent : '',"),
    ("rows.push(liRow('code', 'Code', txt));", "rows.push(liRow('code', T('Code'), txt));"),
    ("rows.push(liRow('callout', 'Note', ib ? ib.textContent : ''));",
     "rows.push(liRow('callout', T('Note'), ib ? ib.textContent : ''));"),
    ("rows.push(liRow('image', 'Image', ''));", "rows.push(liRow('image', T('Image'), ''));"),
    ("rows.push(liRow('shape', 'Shape', ''));", "rows.push(liRow('shape', T('Shape'), ''));"),
    ("rows.push(liRow('table', 'Table', cols + ' × ' + tb.rows.length + ' — ' +",
     "rows.push(liRow('table', T('Table'), cols + ' × ' + tb.rows.length + ' — ' +"),
    ("rows.push(liRow(tn === 'UL' ? 'bullet' : 'num', tn === 'UL' ? 'Bullet' : 'Numbered', li.textContent));",
     "rows.push(liRow(tn === 'UL' ? 'bullet' : 'num', tn === 'UL' ? T('Bullet') : T('Numbered'), li.textContent));"),
    ("if (!rows.length) return '<div class=\"li-empty\">النوتة فاضية لسه.</div>';",
     "if (!rows.length) return '<div class=\"li-empty\">' + T('The note is empty for now.') + '</div>';"),
    ("return '<div class=\"cvh\"><span>Note source · HTML</span><button type=\"button\" id=\"cvCopy\">Copy</button></div>' +",
     "return '<div class=\"cvh\"><span>' + T('Note source · HTML') + '</span><button type=\"button\" id=\"cvCopy\">' + T('Copy') + '</button></div>' +"),
    ("try{ navigator.clipboard.writeText(txt); toast('Code copied'); }",
     "try{ navigator.clipboard.writeText(txt); toast(T('Code copied')); }"),
    ("catch(err){ toast('Copy is blocked in this browser'); }",
     "catch(err){ toast(T('Copy is blocked in this browser')); }"),
    ("toast('Copied'); }catch(e){ toast('Copy is blocked'); }",
     "toast(T('Copied')); }catch(e){ toast(T('Copy is blocked')); }"),
    ("stxt.textContent = 'Auto Saved • ' + fmt(new Date(window.NOTE_AT));",
     "stxt.textContent = T('Auto Saved') + ' • ' + fmt(new Date(window.NOTE_AT));"),
    ("stxt.textContent = 'Saving…';", "stxt.textContent = T('Saving…');"),
    ("stxt.textContent = 'Auto Saved • ' + fmt(new Date(d.at));",
     "stxt.textContent = T('Auto Saved') + ' • ' + fmt(new Date(d.at));"),
    ("if (manual) toast('Saved to your notes in this build');",
     "if (manual) toast(T('Saved to your notes in this build'));"),
    ("stxt.textContent = 'Not saved • connection';", "stxt.textContent = T('Not saved • connection');"),
    ("if (manual) toast('Could not save, try again');", "if (manual) toast(T('Could not save, try again'));"),
    ("stxt.textContent = 'Draft • not saved yet';", "stxt.textContent = T('Draft • not saved yet');"),
]
miss = 0
for old, new in pairs:
    if old not in s:
        print('MISS', old[:70])
        miss += 1
        continue
    s = s.replace(old, new)
open(p, 'w', encoding='utf-8').write(s)
print('done, misses:', miss)
