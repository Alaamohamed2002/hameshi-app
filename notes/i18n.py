# -*- coding: utf-8 -*-
"""The language of the /new/ build.

One choice for the whole app: the auth screens, the home page, the notes, the
editor and the settings all read it from here, so nothing is half Arabic and
half English. The choice is kept in a cookie (so the login page knows it before
there is an account) and in the account's prefs (so a new device follows it).
"""

LANGS = ('en', 'ar')
DEFAULT_LANG = 'en'
COOKIE = 'hameshi_lang'
COOKIE_AGE = 31536000          # a year


def cookie_lang(request):
    """The language picked on this device, or None."""
    try:
        value = request.COOKIES.get(COOKIE)
    except AttributeError:
        return None
    return value if value in LANGS else None


def clean_lang(value):
    return value if value in LANGS else None


def is_rtl(lang):
    return lang == 'ar'


def dir_for(lang):
    return 'rtl' if lang == 'ar' else 'ltr'
