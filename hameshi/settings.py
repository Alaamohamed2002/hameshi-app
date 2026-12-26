import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent


def env(key, default=None):
    return os.environ.get(key, default)


def env_bool(key, default=False):
    v = os.environ.get(key)
    if v is None:
        return default
    return v.strip().lower() in ('1', 'true', 'yes', 'on')


# --- deployment-shaped settings: nothing here depends on DEBUG being on ---
SECRET_KEY = env('HAMESHI_SECRET_KEY', 'dev-only-hameshi-change-me-in-production')
DEBUG = env_bool('HAMESHI_DEBUG', False)
ALLOWED_HOSTS = [h.strip() for h in env('HAMESHI_ALLOWED_HOSTS', '127.0.0.1,localhost').split(',') if h.strip()]
CSRF_TRUSTED_ORIGINS = [o.strip() for o in env('HAMESHI_CSRF_TRUSTED_ORIGINS', '').split(',') if o.strip()]
USE_X_FORWARDED_HOST = env_bool('HAMESHI_BEHIND_PROXY', True)
SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')
SESSION_COOKIE_SECURE = env_bool('HAMESHI_SECURE_COOKIES', False)
CSRF_COOKIE_SECURE = env_bool('HAMESHI_SECURE_COOKIES', False)
SECURE_SSL_REDIRECT = env_bool('HAMESHI_SSL_REDIRECT', False)
SECURE_HSTS_SECONDS = int(env('HAMESHI_HSTS_SECONDS', '0') or 0)
SECURE_HSTS_INCLUDE_SUBDOMAINS = SECURE_HSTS_SECONDS > 0
SECURE_HSTS_PRELOAD = SECURE_HSTS_SECONDS > 0
X_FRAME_OPTIONS = 'DENY'
SECURE_CONTENT_TYPE_NOSNIFF = True
SECURE_REFERRER_POLICY = 'same-origin'
INSTALLED_APPS = [
    'django.contrib.admin','django.contrib.auth','django.contrib.contenttypes',
    'django.contrib.sessions','django.contrib.messages','django.contrib.staticfiles',
    'notes',
]
MIDDLEWARE = [
    'django.middleware.security.SecurityMiddleware',
    'whitenoise.middleware.WhiteNoiseMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'hameshi.middleware.CsrfOriginFallback',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
    'hameshi.middleware.OfflineNewHome',
    'hameshi.middleware.NoStoreAuth',
]
ROOT_URLCONF = 'hameshi.urls'
TEMPLATES = [{
    'BACKEND': 'django.template.backends.django.DjangoTemplates',
    'DIRS': [BASE_DIR / 'templates'],
    'APP_DIRS': True,
    'OPTIONS': {'context_processors': [
        'django.template.context_processors.request',
        'django.contrib.auth.context_processors.auth',
        'django.contrib.messages.context_processors.messages',
        'notes.context_processors.ui',
    ]},
}]
WSGI_APPLICATION = 'hameshi.wsgi.application'
# SQLite by default; set HAMESHI_DB_* to move to Postgres without touching code.
if env('HAMESHI_DB_ENGINE'):
    DATABASES = {'default': {
        'ENGINE': env('HAMESHI_DB_ENGINE'),
        'NAME': env('HAMESHI_DB_NAME', ''),
        'USER': env('HAMESHI_DB_USER', ''),
        'PASSWORD': env('HAMESHI_DB_PASSWORD', ''),
        'HOST': env('HAMESHI_DB_HOST', ''),
        'PORT': env('HAMESHI_DB_PORT', ''),
        'CONN_MAX_AGE': 60,
    }}
else:
    DATABASES = {'default': {'ENGINE': 'django.db.backends.sqlite3', 'NAME': env('HAMESHI_DB_PATH', str(BASE_DIR / 'db.sqlite3'))}}
AUTH_PASSWORD_VALIDATORS = [{'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator', 'OPTIONS': {'min_length': 8}}]
LANGUAGE_CODE = 'ar'
TIME_ZONE = 'Africa/Cairo'
USE_I18N = True
USE_TZ = True
STATIC_URL = '/static/'
STATIC_ROOT = BASE_DIR / 'staticfiles'
STORAGES = {
    'default': {'BACKEND': 'django.core.files.storage.FileSystemStorage'},
    'staticfiles': {'BACKEND': 'whitenoise.storage.CompressedManifestStaticFilesStorage'},
}
STATICFILES_DIRS = [BASE_DIR / 'web']
WEB_DIR = BASE_DIR / 'web'
LOGIN_URL = '/accounts/login/'
LOGIN_REDIRECT_URL = '/'
LOGOUT_REDIRECT_URL = '/accounts/login/'
DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'
