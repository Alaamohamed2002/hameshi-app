"""لينك استعادة كلمة السر: موقّع، له مدة صلاحية، وبيخلص أول ما كلمة السر تتغيّر.

مفيش جدول جديد ولا migration: التوقيع بيتعمل بمفتاح مشتق من هاش كلمة السر الحالية،
فأول ما كلمة السر تتغيّر المفتاح يتغيّر واللينك القديم يبقى مش صالح لوحده.
"""
import base64
import hashlib
import hmac
import json
import secrets
import time

from django.contrib.auth import get_user_model

SALT = b'hameshi-reset-v1'
TTL = 48 * 3600  # اللينك صالح 48 ساعة


def _key(user):
    return hashlib.sha256(SALT + (user.password or '').encode('utf-8')).digest()


def _sig(key, body):
    return hmac.new(key, body.encode('ascii'), hashlib.sha256).hexdigest()[:32]


def make_token(user, ttl=TTL, now=None):
    """(token, expires_at) — expires_at بالثواني من epoch."""
    now = int(now if now is not None else time.time())
    exp = now + int(ttl)
    payload = json.dumps({'u': user.pk, 'e': exp, 'n': secrets.token_hex(6)},
                         separators=(',', ':')).encode('utf-8')
    body = base64.urlsafe_b64encode(payload).rstrip(b'=').decode('ascii')
    return body + '.' + _sig(_key(user), body), exp


def read_token(token):
    """(user, exp) لو اللينك سليم، وإلا (None, سبب): bad / used / expired."""
    token = (token or '').strip()
    try:
        body, sig = token.split('.', 1)
        payload = json.loads(base64.urlsafe_b64decode(body + '=' * (-len(body) % 4)).decode('utf-8'))
        uid = int(payload['u'])
        exp = int(payload['e'])
    except Exception:
        return None, 'bad'
    user = get_user_model().objects.filter(pk=uid).first()
    if user is None:
        return None, 'bad'
    if not hmac.compare_digest(_sig(_key(user), body), sig):
        # غالبًا كلمة السر اتغيّرت بعد ما اللينك اتعمل: اللينك بيخلص بعد أول استخدام
        return None, 'used'
    if time.time() > exp:
        return None, 'expired'
    return user, exp
