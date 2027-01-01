# -*- coding: utf-8 -*-
"""أيقونة لغة النوتة.

الاختيار بسيط وآمن: أول وسم يطابق لغة معروفة، وبعده كلمات العنوان،
ولو مفيش تطابق خالص بترجع أيقونة الكتاب الأصفر. مفيش تخمين من نص النوتة.
"""

import re

LANGS = [
    {'key': 'react', 'src': 'react.svg',
     'words': ['react', 'reactjs', 'react js', 'react (jsx)', 'رياكت', 'رياكت جي اس']},
    {'key': 'python', 'src': 'python.svg',
     'words': ['python', 'python3', 'py', 'بايثون']},
    {'key': 'javascript', 'src': 'javascript.svg',
     'words': ['javascript', 'java script', 'js', 'جافاسكريبت', 'جافا سكريبت']},
    {'key': 'html', 'src': 'html.svg',
     'words': ['html', 'html5', 'اتش تي ام ال']},
    {'key': 'css', 'src': 'css.svg',
     'words': ['css', 'css3', 'سي اس اس']},
]

BOOK = {'key': 'book', 'src': 'book.svg'}

_LATIN = re.compile(r'^[\x20-\x7e]+$')


def _norm(value):
    value = (value or '').replace('\u200e', '').replace('\u200f', '')
    return re.sub(r'\s+', ' ', value).strip().lower()


def from_tag(tag):
    """الوسم لازم يطابق الكلمة بالظبط، مش جزء منها."""
    text = _norm(tag)
    if not text:
        return None
    for item in LANGS:
        if text in item['words']:
            return item
    return None


def from_title(title):
    """في العنوان: الكلمة اللاتينية لازم تيجي لوحدها (react مش reaction)."""
    text = _norm(title)
    if not text:
        return None
    for item in LANGS:
        for word in item['words']:
            if _LATIN.match(word):
                pattern = r'(^|[^a-z0-9+#.])' + re.escape(word) + r'($|[^a-z0-9+#.])'
                if re.search(pattern, text):
                    return item
            elif word in text:
                return item
    return None


def icon_for(title='', tags=None):
    for tag in (tags or []):
        hit = from_tag(tag)
        if hit:
            return {'key': hit['key'], 'src': hit['src']}
    hit = from_title(title)
    if hit:
        return {'key': hit['key'], 'src': hit['src']}
    return {'key': BOOK['key'], 'src': BOOK['src']}
