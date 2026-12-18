# هامشي — what a host needs

The app is a normal Django project. Nothing in it depends on DEBUG being on.

## What to install
    pip install -r requirements.txt

Django 5.2, WhiteNoise (serves the collected static files), Gunicorn.

## What the host must provide
- Python 3.11 or newer.
- One writable directory for SQLite (`db.sqlite3`) — or a Postgres database, see below.
- The `staticfiles/` directory produced by `collectstatic` (already generated here; the host should run it again after any deploy).
- A WSGI process: `gunicorn hameshi.wsgi:application`.
- HTTPS in front of it.

## Environment variables
| name | what it does |
| --- | --- |
| `HAMESHI_SECRET_KEY` | required in production, a long random string |
| `HAMESHI_ALLOWED_HOSTS` | comma-separated hostnames, e.g. `hameshi.example.com` |
| `HAMESHI_CSRF_TRUSTED_ORIGINS` | e.g. `https://hameshi.example.com` |
| `HAMESHI_SECURE_COOKIES=1` | secure session and CSRF cookies, set this once HTTPS is on |
| `HAMESHI_SSL_REDIRECT=1` | redirect http to https (or let the proxy do it) |
| `HAMESHI_HSTS_SECONDS` | 0 by default; raise once HTTPS is confirmed |
| `HAMESHI_DEBUG=1` | only for local work; the default is off |
| `HAMESHI_DB_PATH` | where SQLite lives, default `./db.sqlite3` |
| `HAMESHI_DB_ENGINE` | set to `django.db.backends.postgresql` to move off SQLite; then `HAMESHI_DB_NAME/USER/PASSWORD/HOST/PORT` |

## First deploy
    python manage.py migrate
    python manage.py collectstatic --noinput
    python manage.py createsuperuser      # optional, for /admin/

## Notes
- The note document is stored as JSON (`doc`), so SQLite and Postgres behave identically.
- Uploaded media is not used yet; notes store their images inline in the document.
- Static files are fingerprinted by WhiteNoise, so long cache headers are safe.
