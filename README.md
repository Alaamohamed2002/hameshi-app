# Hameshi · هامشي

A quiet notebook for writing in Arabic and English, built for one person and her notes: paper-cream pages, one orange accent, and the ink left to you.
It runs on the web, keeps every note on the server, and opens the same notebook on a phone and a laptop.

**Live:** https://hameshi.pythonanywhere.com/new/

The new build is served at `/new/`. The root of the site (https://hameshi.pythonanywhere.com) still serves the earlier version of the app, which is left as it was.

## Screenshots

![Home](screenshots/new/home.png)

![All notes](screenshots/new/notes.png)

![Workspaces](screenshots/new/workspaces.png)

![Editor](screenshots/new/editor.png)

![Editor, list view](screenshots/new/editor-list.png)

![Settings, dark](screenshots/new/settings-dark.png)

## Features

**Editor**
- Rich text on a paper sheet, in Arabic (right to left) or English.
- Three view modes: Note, List and Code. List shows the blocks you inserted (tables, code, PDFs, images, shapes, notes, progress) and jumps to one when you tap it. Code shows the note's HTML source.
- Insert menu: table with a rows by columns chooser, code block, PDF file, image, rectangle, circle, arrow, line, progress block, and Important Note callouts.
- Code blocks keep pasted code exactly as copied, line breaks and indentation included, and long lines wrap inside the block instead of running off its edge.
- The code block names its language: HTML, CSS, JavaScript, TypeScript, React (JSX), TSX, Python, C++, C, Java, JSON, SQL, Bash, or Plain text when it cannot tell. It does not guess: anything unclear is Plain text and can be set from the block menu.
- Drawing layer with a pen and an eraser. Ink is kept out of the undo history on purpose: the eraser takes a stroke back.
- Undo and redo that survive a page reload.
- Note settings: font size, font family, text colour and paper background, per note.
- Autosave with a word count, both switchable.
- Save as, PDF export of a note, and templates.

**Notes**
- All notes, Favorites and Trash, with note cards, star and trash actions, restore and delete forever.
- Workspaces: group notes by project. Deleting a workspace never deletes its notes.
- Search, tags and categories.

**Settings**
- Appearance: the name used in the greeting, light, dark or auto theme, six accent colours.
- Editor: auto save, word count, and a compact icon sidebar on phones.
- About: version, account, note counts, and export of every note in one file.

**Mobile**
- The sidebar collapses to an icon rail, and tapping it slides a named panel over the content. Note settings becomes a bottom sheet.

## Offline copy

The build can also be packaged as a folder that runs on a Windows machine with no internet at all: it carries its own Python, Django, fonts, icons, highlighter and every asset, and makes no network request after it is installed. The folder is not kept in this repository (it is about 47 MB); it is built from the same source with the app under `app/`, an embedded runtime under `runtime/`, an empty SQLite database under `data/`, and two launchers: `1 - التثبيت.bat` and `2 - شغّل هامشي.bat`. It does not sync with the website: notes stay in that folder's `data/db.sqlite3`.

## Stack

- Python 3 and Django, with server-rendered templates and small JSON endpoints.
- Plain HTML, CSS and JavaScript on the front end. No build step and no framework.
- SQLite in development, deployed on PythonAnywhere.
- Fonts: Cairo, Baloo 2 and Gochi Hand.

## Project structure

```
hameshi/          Django project (settings, urls, wsgi)
notes/            the app: models, views, forms, export
  views.py        pages and JSON endpoints for the new build
  models.py       notes, categories, tags, preferences
  home_data.py    the data the home page renders
templates/
  new/            the new build: home, notes, workspaces, settings, editor
web/
  JS/new-*.js     one file per feature (theme, notes, workspaces, editor parts)
  CSS/new-*.css   the new build's stylesheets
screenshots/      the images used in this README
manage.py
requirements.txt
```

The new build lives under `/new/`. The earlier pages are still served at `/` and are left as they are.

## Running it yourself

The repository carries no secrets and no data: no settings module with a key, no database, no accounts and no notes.

To run it you need to supply your own:

1. A Django settings module with your own `SECRET_KEY`, `DEBUG` and `ALLOWED_HOSTS`.
2. A database. Run `python manage.py migrate` to create an empty one.
3. Your own account, created with `python manage.py createsuperuser` or the site's sign-up page.
4. `pip install -r requirements.txt`, then `python manage.py runserver`.

Nothing else is needed: no external service, no API key and no paid dependency.
