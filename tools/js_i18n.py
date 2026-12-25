# -*- coding: utf-8 -*-
"""Wrap the user-visible strings of web/JS/new-*.js in T('...') so they follow
the language of the page. Run from the repo root: python3 tools/js_i18n.py"""

import sys

EDITS = {
    'web/JS/new-notes.js': [
        ("window.confirm('Delete this note for ever? This cannot be undone.')",
         "window.confirm(T('Delete this note for ever? This cannot be undone.'))"),
        ("toast('Removed from favourites')", "toast(T('Removed from favourites'))"),
        ("toast(on ? 'Added to favourites' : 'Removed from favourites')",
         "toast(on ? T('Added to favourites') : T('Removed from favourites'))"),
        ("toast('Moved to trash')", "toast(T('Moved to trash'))"),
        ("toast('Note restored')", "toast(T('Note restored'))"),
        ("toast('Deleted for ever')", "toast(T('Deleted for ever'))"),
        ("toast('That did not work, try again')", "toast(T('That did not work, try again'))"),
        ("window.confirm('Empty the trash? Every note in it is deleted for ever.')",
         "window.confirm(T('Empty the trash? Every note in it is deleted for ever.'))"),
        ("toast('Trash emptied')", "toast(T('Trash emptied'))"),
    ],
    'web/JS/new-workspaces.js': [
        ("toast('Workspace renamed')", "toast(T('Workspace renamed'))"),
        ("toast('You already have a workspace with that name')",
         "toast(T('You already have a workspace with that name'))"),
        ("toast('Could not rename it, try again')", "toast(T('Could not rename it, try again'))"),
        ("window.confirm('Delete the workspace \"' + name + '\"? The notes inside it stay, they just lose their workspace.')",
         "window.confirm(T('Delete the workspace') + ' \"' + name + '\"? ' + T('The notes inside it stay, they just lose their workspace.'))"),
        ("toast('Workspace deleted, its notes are still there')",
         "toast(T('Workspace deleted, its notes are still there'))"),
        ("toast('Could not delete it, try again')", "toast(T('Could not delete it, try again'))"),
    ],
    'web/JS/new-theme.js': [
        ("sw.setAttribute('aria-label', 'Dark mode');",
         "sw.setAttribute('aria-label', T('Dark mode'));"),
        ("brand.setAttribute('aria-label', 'Home');",
         "brand.setAttribute('aria-label', T('Home'));"),
    ],
    'web/JS/new-editor-image.js': [
        ("toast('That image would not open.')", "toast(T('That image would not open.'))"),
        ("'<span class=\"rz\" title=\"Resize\"></span><span class=\"rm\" title=\"Remove\">\\u00d7</span></span>'",
         "'<span class=\"rz\" title=\"' + T('Resize') + '\"></span><span class=\"rm\" title=\"' + T('Remove') + '\">\\u00d7</span></span>'"),
    ],
    'web/JS/new-editor-shapes.js': [
        ("'<span class=\"shprz\" title=\"Resize\" role=\"button\" aria-label=\"Resize\"></span>'",
         "'<span class=\"shprz\" title=\"' + T('Resize') + '\" role=\"button\" aria-label=\"' + T('Resize') + '\"></span>'"),
        ("'<span class=\"shprm\" title=\"Remove\" role=\"button\" aria-label=\"Remove\">×</span>'",
         "'<span class=\"shprm\" title=\"' + T('Remove') + '\" role=\"button\" aria-label=\"' + T('Remove') + '\">×</span>'"),
    ],
    'web/JS/new-editor-pdf.js': [
        ("'<span class=\"pdfopen\">فتح</span>'", "'<span class=\"pdfopen\">' + T('Open') + '</span>'"),
        ("toast('الملف مش راضي يتفتح.')", "toast(T('The file would not open.'))"),
    ],
    'web/JS/new-editor-inline.js': [
        ("'<div class=\"lkrow\"><button type=\"button\" class=\"lkgo\">Add link</button>' +\n    '<button type=\"button\" class=\"lkrm\">Remove</button></div>'",
         "'<div class=\"lkrow\"><button type=\"button\" class=\"lkgo\">' + T('Add link') + '</button>' +\n    '<button type=\"button\" class=\"lkrm\">' + T('Remove') + '</button></div>'"),
        ("lkGo.textContent = a ? 'Update' : 'Add link';",
         "lkGo.textContent = a ? T('Update') : T('Add link');"),
        ("b.setAttribute('aria-label', 'Highlight');", "b.setAttribute('aria-label', T('Highlight'));"),
        ("none.textContent = 'None';", "none.textContent = T('None');"),
        ("window.__edToast('Select some text first')", "window.__edToast(T('Select some text first'))"),
    ],
    'web/JS/new-editor-table.js': [
        ("'<div class=\"tprow\"><span>Rows</span>'", "'<div class=\"tprow\"><span>' + T('Rows') + '</span>'"),
        ("'<span>Columns</span>'", "'<span>' + T('Columns') + '</span>'"),
        ("(c ? 'Table colour ' + i : 'No colour')", "(c ? T('Table colour') + ' ' + i : T('No colour'))"),
        ("'<button type=\"button\" class=\"tpgo\">Insert table</button>'",
         "'<button type=\"button\" class=\"tpgo\">' + T('Insert table') + '</button>'"),
    ],
    'web/JS/new-editor-code.js': [
        ("'Copy</button>' +", "' + T('Copy') + '</button>' +"),
        ("var LANGS = ['Auto detect',", "var LANGS = [T('Auto detect'),"),
        ("(b.dataset.l === 'Auto detect')", "(b.dataset.l === T('Auto detect'))"),
        ("// write code here", "// write code here"),
    ],
    'web/JS/new-editor-draw.js': [
        ("var NAMES = { ink: 'Ink', orange: 'Orange', green: 'Green', brick: 'Brick', slate: 'Slate' };",
         "var NAMES = { ink: 'Ink', orange: 'Orange', green: 'Green', brick: 'Brick', slate: 'Slate' };\n"
         "  function nm(k) { return T(NAMES[k] || k); }"),
        ("'<div class=\"drawhead\"><b>' + (erasing ? 'Eraser' : 'Pen') + '</b>'",
         "'<div class=\"drawhead\"><b>' + T(erasing ? 'Eraser' : 'Pen') + '</b>'"),
        ("'<button type=\"button\" class=\"dclose\" aria-label=\"Close\">'",
         "'<button type=\"button\" class=\"dclose\" aria-label=\"' + T('Close') + '\">'"),
        ("'<p class=\"dhint\">The eraser removes a whole stroke. Pick the pen to draw again.</p>'",
         "'<p class=\"dhint\">' + T('The eraser removes a whole stroke. Pick the pen to draw again.') + '</p>'"),
        ("'<div class=\"drow\"><button type=\"button\" class=\"dpen\">Pen</button></div>'",
         "'<div class=\"drow\"><button type=\"button\" class=\"dpen\">' + T('Pen') + '</button></div>'"),
        ("'<div class=\"drow\"><span class=\"dlab\">Width</span><div class=\"dw\">'",
         "'<div class=\"drow\"><span class=\"dlab\">' + T('Width') + '</span><div class=\"dw\">'"),
        ("'<div class=\"drow\"><span class=\"dlab\">Colour</span><div class=\"dc\">'",
         "'<div class=\"drow\"><span class=\"dlab\">' + T('Colour') + '</span><div class=\"dc\">'"),
        ("+ '\" aria-label=\"' + NAMES[t] + '\"></button>';",
         "+ '\" aria-label=\"' + nm(t) + '\"></button>';"),
        ("'<div class=\"drow\"><button type=\"button\" class=\"ders\">Eraser</button></div>'",
         "'<div class=\"drow\"><button type=\"button\" class=\"ders\">' + T('Eraser') + '</button></div>'"),
    ],
    'web/JS/new-editor-outline.js': [
        ("'Important Note'", "'Important Note'"),
    ],
}

EXTRA_AR = {
    "The notes inside it stay, they just lose their workspace.":
        "النوتات اللي جواها بتفضل، بس بتفقد مساحة العمل.",
}


def main():
    for path, pairs in EDITS.items():
        s = open(path, encoding='utf-8').read()
        for old, new in pairs:
            if old not in s:
                print('MISS', path, old[:70])
                continue
            s = s.replace(old, new)
        open(path, 'w', encoding='utf-8').write(s)
        print('ok', path)


if __name__ == '__main__':
    main()
