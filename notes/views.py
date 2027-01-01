import json
import re
import uuid
from datetime import timedelta
from django.contrib.auth import login, logout
from django.contrib.auth.forms import UserCreationForm, AuthenticationForm
from django.contrib.auth.decorators import login_required
from django import forms
from django.forms.utils import ErrorList
from django.utils.http import url_has_allowed_host_and_scheme
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from . import reset as reset_link
from functools import wraps
from django.conf import settings
from django.http import HttpResponse, JsonResponse, HttpResponseBadRequest
from django.shortcuts import render, redirect
from django.views.decorators.csrf import ensure_csrf_cookie
from django.views.decorators.http import require_http_methods
from django.db import transaction
from django.db.models import Count, F, Q
from django.utils import timezone
from django.utils import translation
from urllib.parse import quote
from .models import Note, Category, DraftNote, Tag, WritingTime, UserPref, plain_preview
from . import home_data
from . import lang_icon
from .home_data import L
from .i18n import DEFAULT_LANG, COOKIE as LANG_COOKIE, COOKIE_AGE as LANG_COOKIE_AGE, clean_lang


def static_version():
    """A stamp that changes on every deploy, so a phone never runs a cached bundle."""
    newest = 0
    for rel in ('index.html', 'CSS/main.css', 'CSS/pwa.css', 'CSS/redesign.css',
                'assets/fonts/fonts-extra.css', 'JS/app.js', 'JS/export.js', 'JS/sync.js', 'JS/scene.js',
                'JS/pwa.js', 'JS/redesign.js', 'JS/sidepanel.js', 'manifest.webmanifest', 'sw.js',
                'v2.html', 'JS/v2-extras.js', 'JS/sw-v2.js'):
        try:
            newest = max(newest, int((settings.WEB_DIR / rel).stat().st_mtime))
        except OSError:
            pass
    return str(newest or 1)


@login_required
@ensure_csrf_cookie
def app_shell(request):
    html = (settings.WEB_DIR / 'index.html').read_text(encoding='utf-8')
    return HttpResponse(html.replace('__V__', static_version()))


@ensure_csrf_cookie
def root_redirect(request):
    """الجذر بقى تحويل على البناء الجديد /new/ — بلا تغيير في مساراته ولا في عامله.

    القديم (/old/) لسه شغال كخطة احتياطية، وapp_shell_v2 تحت زي ما هي للرجوع بسطر واحد.
    """
    return redirect('/new/')


def app_shell_v2(request):
    """النسخة القديمة (v2) — مش بتتخدم على الجذر خلاص، سايبينها للرجوع بس."""
    if not request.user.is_authenticated:
        return redirect('/accounts/login/?next=/')
    html = (settings.WEB_DIR / 'v2.html').read_text(encoding='utf-8')
    return HttpResponse(html.replace('__V__', static_version()))


def category_for(user, name):
    if not name:
        return None
    cat, _ = Category.objects.get_or_create(owner=user, name=name)
    return cat


@login_required
@require_http_methods(['GET', 'POST'])
def categories_api(request):
    if request.method == 'GET':
        return JsonResponse({'categories': [
            {'id': c.id, 'name': c.name, 'count': c.notes.count()} for c in request.user.categories.all()
        ]})
    try:
        data = json.loads(request.body.decode('utf-8'))
    except Exception:
        return HttpResponseBadRequest('bad json')
    name = (data.get('name') or '').strip()[:60]
    if not name:
        return HttpResponseBadRequest('name required')
    cat, _ = Category.objects.get_or_create(owner=request.user, name=name)
    return JsonResponse({'id': cat.id, 'name': cat.name, 'count': cat.notes.count()}, status=201)


@login_required
@require_http_methods(['PATCH', 'DELETE'])
def category_detail(request, pk):
    try:
        cat = request.user.categories.get(pk=pk)
    except Category.DoesNotExist:
        return JsonResponse({'error': 'not found'}, status=404)
    if request.method == 'DELETE':
        cat.delete()          # notes fall back to uncategorised, they are not deleted
        return JsonResponse({'deleted': True})
    try:
        data = json.loads(request.body.decode('utf-8'))
    except Exception:
        return HttpResponseBadRequest('bad json')
    name = (data.get('name') or '').strip()[:60]
    if not name:
        return HttpResponseBadRequest('name required')
    if request.user.categories.filter(name=name).exclude(pk=cat.pk).exists():
        return JsonResponse({'error': 'exists'}, status=409)
    cat.name = name
    cat.save()
    return JsonResponse({'id': cat.id, 'name': cat.name, 'count': cat.notes.count()})


@login_required
def me(request):
    u = request.user
    name = (u.get_full_name() or u.username or '').strip()
    return JsonResponse({'username': u.username, 'name': name, 'full': u.get_full_name().strip(), 'email': u.email or ''})


@login_required
@require_http_methods(['GET', 'POST'])
def notes_api(request):
    """GET: the list, summaries only. POST: create or update one note."""
    if request.method == 'GET':
        live = request.user.notes.filter(deleted_at__isnull=True)
        dead = list(request.user.notes.filter(deleted_at__isnull=False)
                    .values_list('client_id', flat=True))
        return JsonResponse({'notes': [n.summary() for n in live], 'deleted': dead})

    try:
        data = json.loads(request.body.decode('utf-8'))
    except Exception:
        return HttpResponseBadRequest('bad json')

    cid = (data.get('client_id') or '').strip()[:40]
    if not cid:
        return HttpResponseBadRequest('client_id required')

    cat_name = (data.get('category') or '').strip()[:60]
    fav = data.get('fav', None)
    doc = data.get('doc')
    if not isinstance(doc, dict):
        return HttpResponseBadRequest('doc must be an object')

    with transaction.atomic():
        note = Note.objects.select_for_update().filter(owner=request.user, client_id=cid).first()
        if note is not None and note.deleted_at is not None:
            # she threw it away: a copy that was left open somewhere does not get a vote
            return JsonResponse({'deleted': True, 'id': cid}, status=409)
        if note is None:
            note = Note(owner=request.user, client_id=cid, rev=1)
        if fav is not None:
            note.fav = bool(fav)
            note.title = (data.get('title') or '')[:200]
            note.style = (data.get('style') or 'cream')[:20]
            note.category = category_for(request.user, cat_name)
            note.doc = doc
            note.preview = plain_preview(doc.get('html', ''))
            note.save()
            return JsonResponse(note.full(), status=201)

        base = data.get('base_rev')
        if base is not None and int(base) != note.rev:
            # two copies disagree: refuse rather than silently overwrite the newer one
            return JsonResponse({'conflict': True, 'server': note.full()}, status=409)

        note.title = (data.get('title') or '')[:200]
        note.style = (data.get('style') or 'cream')[:20]
        note.category = category_for(request.user, cat_name)
        note.doc = doc
        note.preview = plain_preview(doc.get('html', ''))
        note.rev = note.rev + 1
        note.save()
        return JsonResponse(note.full())


@login_required
@require_http_methods(['GET', 'DELETE'])
def note_detail(request, client_id):
    try:
        note = request.user.notes.get(client_id=client_id)
    except Note.DoesNotExist:
        return JsonResponse({'error': 'not found'}, status=404)
    if request.method == 'DELETE':
        # keep the row as a tombstone so the delete wins over any stale copy elsewhere
        if note.deleted_at is None:
            note.deleted_at = timezone.now()
            note.rev = note.rev + 1
            note.save()
        return JsonResponse({'deleted': True})
    if note.deleted_at is not None:
        return JsonResponse({'error': 'not found', 'deleted': True}, status=404)
    return JsonResponse(note.full())


def pick_lang(request):
    """The language of the /new/ build: the cookie first (it is the only thing an
    anonymous visitor has), then the account's own choice, then English.

    One rule for every page, so the login screen and the app can never disagree."""
    picked = clean_lang(request.COOKIES.get(LANG_COOKIE))
    if picked:
        return picked
    user = getattr(request, 'user', None)
    if user is not None and getattr(user, 'is_authenticated', False):
        stored = _user_prefs(user).get('lang')
        if clean_lang(stored):
            return stored
    return DEFAULT_LANG


def ui_lang(request):
    """Same language as the rest of the build, for the auth screens and for
    Django's own form errors."""
    return pick_lang(request)


def _v2(request):
    """كل الموقع بقى v2؛ بس القشرة القديمة على /old/ هي v1."""
    return not request.path.startswith('/old/')


def v2_redirect(request, rest=''):
    """روابط /v2/ القديمة تفضل شغالة بعد ما بقت النسخة الجديدة على الجذر."""
    if rest == 'sw.js':
        return redirect('/sw-v2.js')
    return redirect('/' + rest)


def _home(request):
    return 'app-v2' if _v2(request) else 'app'


def _after_login(request):
    """بعد الدخول: لو جاية من /old/ ترجعله، غير كده تروح للنسخة الجديدة."""
    nxt = request.POST.get('next') or request.GET.get('next') or ''
    if nxt.startswith('/old/'):
        return redirect(nxt)
    return redirect(_home(request))


def signup(request):
    if request.user.is_authenticated:
        return redirect(_home(request))
    lang = ui_lang(request)
    with translation.override(lang):
        form = UserCreationForm(request.POST or None)
        if request.method == 'POST' and form.is_valid():
            user = form.save()
            login(request, user)
            return _after_login(request)
        tpl = 'auth_v2.html' if _v2(request) else 'auth.html'
        return render(request, tpl, {'form': form, 'mode': 'signup', 'lang': lang, 'next': request.GET.get('next', '')})


def login_view(request):
    if request.user.is_authenticated:
        return redirect(_home(request))
    lang = ui_lang(request)
    with translation.override(lang):
        form = AuthenticationForm(request, data=request.POST or None)
        if request.method == 'POST' and form.is_valid():
            login(request, form.get_user())
            return _after_login(request)
        tpl = 'auth_v2.html' if _v2(request) else 'auth.html'
        return render(request, tpl, {'form': form, 'mode': 'login', 'lang': lang, 'next': request.GET.get('next', '')})


def logout_view(request):
    logout(request)
    return redirect('login')


@login_required
def export_notes(request):
    """Every note as one JSON file: her way out of this copy, any time."""
    payload = {
        'app': 'hameshi',
        'format': 1,
        'exported_at': timezone.now().strftime('%Y-%m-%dT%H:%M:%S'),
        'account': request.user.username,
        'categories': [c.name for c in request.user.categories.all()],
        'notes': [n.full_export() for n in request.user.notes.filter(deleted_at__isnull=True)],
    }
    body = json.dumps(payload, ensure_ascii=False, indent=1)
    resp = HttpResponse(body, content_type='application/json; charset=utf-8')
    stamp = timezone.now().strftime('%Y-%m-%d')
    resp['Content-Disposition'] = 'attachment; filename="hameshi-notes-%s.json"' % stamp
    return resp

# --- التطبيق على الموبايل: المانيفست وعامل الخدمة لازم يتخدموا من جذر الموقع،
# --- عشان المتصفح يقبل يثبّت الموقع كتطبيق ويشتغل من غير نت.
def _web_file(name, content_type, extra=None):
    try:
        body = (settings.WEB_DIR / name).read_text(encoding='utf-8')
    except OSError:
        return HttpResponse('not found', status=404, content_type='text/plain; charset=utf-8')
    response = HttpResponse(body, content_type=content_type)
    response['Cache-Control'] = 'no-cache'
    for key, value in (extra or {}).items():
        response[key] = value
    return response


def manifest_view(request):
    return _web_file('manifest.webmanifest', 'application/manifest+json')


def service_worker(request):
    """مفتاح إيقاف: العامل القديم اللي على الجذر بيتشال، مبقاش له لازمة.

    الجذر بقى تحويل على /new/، و/new/ له عامله الخاص على scope /new/. أي جهاز لسه
    فيه العامل القديم بيسحب الملف ده، يمسح كاشه، ويفصل نفسه.
    """
    from .pwa import KILL_SW
    resp = HttpResponse(KILL_SW, content_type='text/javascript; charset=utf-8')
    resp['Service-Worker-Allowed'] = '/'
    resp['Cache-Control'] = 'no-cache'
    return resp


def v2_service_worker(request):
    """نفس مفتاح الإيقاف: عامل نسخة v2 القديم بيتشال برضه."""
    return service_worker(request)



# --- التطبيق الجديد: بيتبني صفحة صفحة على /new/، والجذر و /old/ ما بيتلمسوش ---------
def _new_lang(request):
    """لغة النسخة الجديدة: نفس الاختيار المحفوظ، وإلا إنجليزي زي التصميم."""
    return pick_lang(request)


def _lang_redirect(request):
    """?lang=ar|en على صفحات /new/ بتحفظ الاختيار وترجع لنفس الصفحة."""
    pick = request.GET.get('lang')
    if pick in ('ar', 'en'):
        return pick
    return None


def _ago(dt):
    """A short relative time, the way the recent list says it."""
    secs = max(1, int((timezone.now() - dt).total_seconds()))
    if secs < 60:
        return 'Just now'
    mins = secs // 60
    if mins < 60:
        return '%d min ago' % mins if mins > 1 else '1 min ago'
    hours = mins // 60
    if hours < 24:
        return '%d hours ago' % hours if hours > 1 else '1 hour ago'
    days = hours // 24
    if days == 1:
        return 'Yesterday'
    if days < 7:
        return '%d days ago' % days
    if days < 30:
        w = days // 7
        return '%d week ago' % w if w == 1 else '%d weeks ago' % w
    return dt.strftime('%d %b')


# ---------------------------------------------------------------------------
# صفحة الرئيسية — المحتوى ستاتيك دلوقتي زي ما آلاء طلبت.
# كل حاجة بتتقرأ من المكان الواحد ده، فلما نوصّلها بالداتا بيز بعدين
# بنغيّر الدالة دي بس (أو بنبني نفس الشكل من الكويريز) والتيمبليت مايتلمسش.
# ---------------------------------------------------------------------------
# ---------------------------------------------------------------------------
# بناء جديد: بوابة الدخول. كل صفحات /new/ مقفولة، والزائر اللي مش داخل بيتحوّل
# لصفحة الدخول الجديدة ومعاه عنوان الصفحة اللي كان رايحها، وبيرجع لها بعد الدخول.
# ---------------------------------------------------------------------------

def _new_next(request, fallback='/new/'):
    """العنوان اللي نرجع له بعد الدخول — بس لو جوه /new/ وعلى نفس الموقع."""
    raw = request.POST.get('next') or request.GET.get('next') or ''
    if raw and url_has_allowed_host_and_scheme(raw, allowed_hosts={request.get_host()},
                                               require_https=request.is_secure()):
        if raw.startswith('/new/'):
            return raw
    return fallback


def _asset_v(*rels):
    """بصمة على ملفات الصفحة، عشان المتصفح ما يمسكش نسخة قديمة بعد أي تعديل."""
    try:
        return int(max((settings.WEB_DIR / r).stat().st_mtime for r in rels))
    except (OSError, ValueError):
        return 0


def _new_asset_v():
    return _asset_v('CSS/new-auth.css', 'JS/new-auth.js')


def new_login_required(view):
    @wraps(view)
    def _wrapped(request, *args, **kwargs):
        if not request.user.is_authenticated:
            return redirect('/new/login/?next=' + quote(request.get_full_path(), safe='/'))
        return view(request, *args, **kwargs)
    return _wrapped


# نصوص الأخطاء بكلام مفهوم، عربي وإنجليزي، وكل واحدة جنب الحقل بتاعها
_AUTH_TXT = {
    'en': {
        'email_required': 'Enter your email address.',
        'email_invalid': "That doesn't look like an email address. Check for a missing @ or a typo.",
        'email_unique': 'There is already an account with this email. Sign in instead.',
        'email_long': 'That email is too long.',
        'pw_required': 'Choose a password.',
        'pw_short': 'Use at least 8 characters.',
        'pw_common': 'That password is too common. Pick something less guessable.',
        'pw_numeric': "Don't use numbers only.",
        'pw_similar': 'That is too close to your email. Pick something else.',
        'pw2_required': 'Type the password again.',
        'pw2_mismatch': "The two passwords don't match.",
        'login_email_required': 'Enter your email address.',
        'login_pw_required': 'Enter your password.',
    },
    'ar': {
        'email_required': 'اكتبي إيميلك.',
        'email_invalid': 'ده مش شكل إيميل. شوفي فيه @ ناقصة ولا حرف غلط.',
        'email_unique': 'فيه حساب بالإيميل ده بالفعل. ادخلي بيه بدل ما تعملي واحد جديد.',
        'email_long': 'الإيميل ده طويل أوي.',
        'pw_required': 'اختاري كلمة سر.',
        'pw_short': 'خليها 8 حروف على الأقل.',
        'pw_common': 'كلمة السر دي شائعة أوي. اختاري حاجة أصعب في التخمين.',
        'pw_numeric': 'متخليهاش أرقام بس.',
        'pw_similar': 'قريبة أوي من الإيميل. اختاري حاجة تانية.',
        'pw2_required': 'اكتبي كلمة السر تاني.',
        'pw2_mismatch': 'كلمتين السر مش زي بعض.',
        'login_email_required': 'اكتبي إيميلك.',
        'login_pw_required': 'اكتبي كلمة السر.',
    },
}

# كود الخطأ -> النص بتاعه. دجانجو بيحط أخطاء قواعد كلمة السر على الحقل التاني،
# فالخريطة دي بتشتغل على أي حقل.
_REQUIRED_KEY = {
    'username': 'email_required',
    'password1': 'pw_required',
    'password2': 'pw2_required',
    'password': 'login_pw_required',
}
_CODE_KEY = {
    'invalid': 'email_invalid',
    'unique': 'email_unique',
    'max_length': 'email_long',
    'password_too_short': 'pw_short',
    'password_too_common': 'pw_common',
    'password_entirely_numeric': 'pw_numeric',
    'password_too_similar': 'pw_similar',
    'password_mismatch': 'pw2_mismatch',
}


# قواعد كلمة السر دجانجو بيحطها على حقل التأكيد، وهي في الحقيقة عن كلمة السر
# نفسها — فنرجّعها لمكانها اللي المستخدم كتب فيه.
_PW_RULES = ('password_too_short', 'password_too_common',
             'password_entirely_numeric', 'password_too_similar')


def _plain_errors(form, lang):
    """بيستبدل رسايل دجانجو الجاهزة بكلام مفهوم، وكل واحدة جنب حقلها."""
    if not form._errors:
        return
    t = _AUTH_TXT.get(lang, _AUTH_TXT['en'])
    moved = {}
    for field, errs in form.errors.as_data().items():
        msgs = []
        for e in errs:
            key = _REQUIRED_KEY.get(field) if e.code == 'required' else _CODE_KEY.get(e.code)
            if key:
                msgs.append(t[key])
            if e.code in _PW_RULES and field == 'password2':
                moved.setdefault('password1', []).append(t[_CODE_KEY[e.code]])
        if msgs:
            form._errors[field] = ErrorList(msgs)
    for field, msgs in moved.items():
        form._errors[field] = ErrorList(msgs)


class NewLoginForm(AuthenticationForm):
    """نفس فورم دجانجو، بس الأخطاء بكلام مفهوم."""
    def __init__(self, *a, lang='en', **kw):
        super().__init__(*a, **kw)
        self._lang = lang

    def full_clean(self):
        super().full_clean()
        _plain_errors(self, self._lang)


class NewSignupForm(UserCreationForm):
    """تسجيل بإيميل حقيقي: الشكل بيتأكد منه السيرفر، والتكرار بيقولها بوضوح."""
    username = forms.EmailField(
        label='Email', max_length=150,
        error_messages={'required': 'Enter your email address.',
                        'invalid': "That doesn't look like an email address.",
                        'max_length': 'That email is too long.'})

    def __init__(self, *a, lang='en', **kw):
        super().__init__(*a, **kw)
        self._lang = lang
        self.fields['username'].widget.attrs.pop('autofocus', None)

    def clean_username(self):
        return (self.cleaned_data.get('username') or '').strip().lower()

    def full_clean(self):
        super().full_clean()
        _plain_errors(self, self._lang)


def _note_kind(note):
    """نوع النوتة من محتواها: بيتحدد من المستند نفسه، مش من حاجة محفوظة زيادة."""
    doc = note.doc if isinstance(note.doc, dict) else {}
    st = note.settings if isinstance(note.settings, dict) else {}
    if st.get('ink'):
        return 'draw'
    # العنوان بيغلب: نوتة اسمها Python أو CSS أو HTML أو JS ليها أيقونتها
    t = (note.title or '').strip().lower()
    if 'python' in t or 'django' in t or t.startswith('py'):
        return 'py'
    if 'css' in t:
        return 'css'
    if 'html' in t:
        return 'html'
    if 'javascript' in t or t.startswith('js') or ' js' in t:
        return 'js'
    html = (doc.get('html') or '').lower()
    if '<table' in html:
        return 'table'
    if 'class="code' in html or '<pre' in html:
        return 'code'
    if 'class="ck' in html:
        return 'check'
    if '<img' in html:
        return 'image'
    if '<ul' in html or '<ol' in html:
        return 'list'
    return 'text'


def _note_card(note, now=None, lang='en'):
    """بيانات الكارت في صفحة النوتات: من غير المستند، عشان النت البطيء."""
    cat = note.category.name if note.category_id else ''
    return {
        'id': note.client_id,
        'title': (note.title or '').strip(),
        'preview': (note.preview or '').strip(),
        'kind': (getattr(note, 'kind', '') or 'note'),
        'kind_label': _kind_label(getattr(note, 'kind', '') or 'note', lang),
        'cat': cat,
        'chip': home_data._colour(cat, home_data.CHIPS) if cat else '',
        'fav': note.fav,
        'kind': _note_kind(note),
        'langtags': [{'name': t.name, 'src': lang_icon.icon_for('', [t.name])['src']}
                     for t in note.tags.all()],
        'when': home_data.relative_time(note.updated_at, now, lang),
        'at': timezone.localtime(note.updated_at).strftime('%d %b %Y · %H:%M'),
    }


def _workspace_cards(user):
    """مساحات العمل: كل تصنيف عندها وعدد النوتات الحقيقية اللي جواه."""
    from django.db.models import Count, Q
    cats = (user.categories.all()
            .annotate(n=Count('notes', filter=Q(notes__deleted_at__isnull=True,
                                                notes__archived=False)))
            .order_by('name'))
    return [{
        'id': c.pk,
        'name': c.name,
        'count': c.n,
        'dot': home_data._colour(c.name, home_data.DOTS),
        'chip': home_data._colour(c.name, home_data.CHIPS),
    } for c in cats]


def _sidebar_tree(user):
    return [{'name': c.name, 'dot': home_data._colour(c.name, home_data.DOTS),
             'open': False, 'kids': []} for c in user.categories.all().order_by('name')]


@new_login_required
@ensure_csrf_cookie
def new_workspaces(request):
    """صفحة مساحات العمل: القايمة، وإنشاء مساحة جديدة."""
    lang = pick_lang(request)
    items = _workspace_cards(request.user)
    return render(request, 'new/workspaces.html', {
        'mode': 'workspaces',
        'page_title': L('Workspaces', 'مساحات العمل', lang),
        'page_sub': L('Your workspaces, and the notes inside them.',
                      'مساحات عملك، والنوتات اللي جواها.', lang),
        'items': items,
        'count': len(items),
        'tree': _sidebar_tree(request.user),
        'av': _asset_v('CSS/new-notes.css', 'CSS/new-workspaces.css', 'JS/new-workspaces.js'),
    })


_PREFS_READY = False


def ensure_prefs_table():
    """جدول اختيارات الإعدادات بيتعمل أول مرة لوحده (مفيش صلاحية migrate من هنا)."""
    global _PREFS_READY
    if _PREFS_READY:
        return
    try:
        from django.db import connection
        if 'notes_userpref' not in connection.introspection.table_names():
            with connection.schema_editor() as se:
                se.create_model(UserPref)
            try:
                from django.db.migrations.recorder import MigrationRecorder
                MigrationRecorder(connection).record_applied('notes', '0006_userpref')
            except Exception:
                pass
    except Exception:
        pass
    _PREFS_READY = True


def _user_prefs(user):
    try:
        ensure_prefs_table()
        row = UserPref.objects.filter(owner=user).first()
        return row.data if row else {}
    except Exception:
        return {}


@new_login_required
def new_prefs(request):
    """اختيارات الإعدادات: قراءة، وحفظ لكل حساب عشان تفضل معاها على أي جهاز."""
    if request.method == 'POST':
        try:
            body = json.loads(request.body.decode('utf-8') or '{}')
        except Exception:
            body = {}
        data = body.get('prefs') if isinstance(body.get('prefs'), dict) else body
        keep = {}
        for key in ('theme', 'accent', 'accent_d', 'autosave', 'wordcount', 'sidebar_min', 'name', 'lang'):
            if key in data:
                val = data[key]
                if key == 'name':
                    val = (val or '').strip()[:40] if isinstance(val, str) else ''
                if key == 'lang' and not clean_lang(val):
                    continue
                keep[key] = val
        ensure_prefs_table()
        row, _ = UserPref.objects.get_or_create(owner=request.user, defaults={'data': {}})
        merged = dict(row.data or {})
        merged.update(keep)
        row.data = merged
        row.save(update_fields=['data'])
        response = JsonResponse({'ok': True, 'prefs': row.data})
        if 'lang' in keep:
            response.set_cookie(LANG_COOKIE, keep['lang'], max_age=LANG_COOKIE_AGE, samesite='Lax')
        return response
    return JsonResponse({'prefs': _user_prefs(request.user)})


@new_login_required
def new_settings(request):
    """صفحة الإعدادات: الحساب، وتصدير الملاحظات واستيرادها."""
    ensure_note_extras()
    notes = request.user.notes.filter(deleted_at__isnull=True)
    try:
        import_created = int(request.GET.get('imported') or 0)
    except ValueError:
        import_created = 0
    try:
        import_skipped = int(request.GET.get('skipped') or 0)
    except ValueError:
        import_skipped = 0
    return render(request, 'new/settings.html', {
        'nav': 'settings',
        'import_done': 'imported' in request.GET,
        'import_created': import_created,
        'import_skipped': import_skipped,
        'import_error': 'import_error' in request.GET,
        'build': L('New build · v2 · 25 Dec 2026', 'النسخة الجديدة · v2 · ٢٥ ديسمبر ٢٠٢٦', pick_lang(request)),
        'prefs': _user_prefs(request.user),
        'name': home_data.display_name(request.user),
        'email': (request.user.email or request.user.get_username() or ''),
        'note_count': notes.count(),
        'fav_count': notes.filter(fav=True).count(),
        'tag_count': Tag.objects.filter(owner=request.user).count(),
        'ws_count': request.user.categories.count(),
        'tree': _sidebar_tree(request.user),
        'av': _asset_v('CSS/new-notes.css', 'CSS/new-settings.css'),
    })


@new_login_required
def new_import(request):
    """استيراد ملف تصدير هامشي: بيرجّع النوتات كلها زي ما كانت.

    بيقرا نفس الشكل اللي /api/export/ بيكتبه (وكمان النسخة القديمة اللي فيها
    client_id). النوتة اللي client_id بتاعها موجود أصلاً بتتخطى، فاستيراد نفس
    الملف مرتين مايعملش نسخ مكررة.
    """
    if request.method != 'POST':
        return redirect('/new/settings/')
    ensure_note_extras()
    upload = request.FILES.get('file')
    raw = ''
    if upload is not None:
        try:
            raw = upload.read().decode('utf-8-sig')
        except (UnicodeDecodeError, AttributeError):
            raw = ''
    if not raw:
        raw = request.POST.get('json') or ''
    try:
        data = json.loads(raw) if raw.strip() else None
    except ValueError:
        data = None
    if not isinstance(data, dict) or not isinstance(data.get('notes'), list):
        return redirect('/new/settings/?import_error=1#tab-about')

    user = request.user
    created = skipped = 0
    for item in data['notes']:
        if not isinstance(item, dict):
            continue
        cid = str(item.get('id') or item.get('client_id') or '').strip()[:40]
        if not cid:
            continue
        if Note.objects.filter(owner=user, client_id=cid).exists():
            skipped += 1
            continue
        cat = None
        cat_name = (item.get('category') or '').strip()[:60]
        if cat_name:
            cat, _ = Category.objects.get_or_create(owner=user, name=cat_name)
        doc = item.get('doc') if isinstance(item.get('doc'), dict) else {}
        settings_obj = item.get('settings') if isinstance(item.get('settings'), dict) else {}
        note = Note(
            owner=user,
            client_id=cid,
            title=(item.get('title') or '')[:200],
            style=(item.get('style') or 'cream')[:20],
            doc=doc,
            fav=bool(item.get('fav')),
            pinned=bool(item.get('pinned')),
            kind=(item.get('kind') or 'note')[:16],
            settings=settings_obj,
            category=cat,
            archived=bool(item.get('archived')),
        )
        note.preview = plain_preview(doc.get('html', ''))
        note.save()
        for tname in (item.get('tags') or []):
            tname = str(tname).strip()[:40]
            if not tname:
                continue
            tag, _ = Tag.objects.get_or_create(owner=user, name=tname)
            note.tags.add(tag)
        created += 1
    return redirect('/new/settings/?imported=%d&skipped=%d#tab-about' % (created, skipped))


@new_login_required
def new_workspace_create(request):
    """إنشاء مساحة عمل: فورم عادي، وبعدها رجوع للصفحة."""
    if request.method != 'POST':
        return redirect('/new/workspaces/')
    name = (request.POST.get('name') or '').strip()[:60]
    if name:
        Category.objects.get_or_create(owner=request.user, name=name)
    return redirect('/new/workspaces/')


@new_login_required
@ensure_csrf_cookie
def new_workspace_detail(request, name):
    """نوتات مساحة عمل واحدة، بنفس كروت صفحة النوتات."""
    cat = request.user.categories.filter(name=name).first()
    if cat is None:
        return redirect('/new/workspaces/')
    now = timezone.now()
    qs = (request.user.notes
          .filter(category=cat, archived=False, deleted_at__isnull=True)
          .select_related('category').prefetch_related('tags').order_by('-updated_at'))
    lang = pick_lang(request)
    cards = [_note_card(n, now, lang) for n in qs[:300]]
    return render(request, 'new/notes.html', {
        'mode': 'workspace',
        'page_title': cat.name,
        'page_sub': L('Notes in this workspace.', 'النوتات اللي في مساحة العمل دي.', lang),
        'cards': cards,
        'count': len(cards),
        'tree': _sidebar_tree(request.user),
        'ws_name': cat.name,
        'av': _asset_v('CSS/new-notes.css', 'JS/new-notes.js'),
    })


@require_http_methods(['POST'])
def new_workspace_action(request, pk, action):
    """تغيير اسم مساحة عمل أو حذفها — والنوتات تفضل موجودة من غير مساحة."""
    if not request.user.is_authenticated:
        return JsonResponse({'error': 'signin'}, status=403)
    cat = request.user.categories.filter(pk=pk).first()
    if cat is None:
        return JsonResponse({'error': 'not found'}, status=404)
    if action == 'rename':
        try:
            data = json.loads(request.body.decode('utf-8') or '{}')
        except Exception:
            data = {}
        name = (data.get('name') or request.POST.get('name') or '').strip()[:60]
        if not name:
            return JsonResponse({'error': 'name required'}, status=400)
        if request.user.categories.filter(name=name).exclude(pk=cat.pk).exists():
            return JsonResponse({'error': 'exists'}, status=409)
        cat.name = name
        cat.save(update_fields=['name'])
        return JsonResponse({'ok': True, 'name': name})
    if action == 'delete':
        cat.delete()          # النوتات بتفضل، وبترجع من غير مساحة
        return JsonResponse({'ok': True})
    return JsonResponse({'error': 'unknown action'}, status=400)


# أنواع النوتة: القيمة في الداتابيز، الإنجليزي، والعربي
NOTE_KINDS = [
    ('note', 'Note', 'نوتة'),
    ('task', 'Task', 'مهمة'),
    ('idea', 'Idea', 'فكرة'),
    ('ref', 'Reference', 'مرجع'),
]


def _kind_label(kind, lang):
    for k, en, ar in NOTE_KINDS:
        if k == kind:
            return ar if lang == 'ar' else en
    return 'نوتة' if lang == 'ar' else 'Note'


def _kind_chips(qs, lang, active):
    """شرايط فلترة النوع في صفحة الملاحظات."""
    out = [{'kind': '', 'label': L('All', 'الكل', lang), 'n': qs.count(),
            'on': not active, 'url': '/new/notes/'}]
    for k, en, ar in NOTE_KINDS:
        out.append({'kind': k, 'label': ar if lang == 'ar' else en, 'n': qs.filter(kind=k).count(),
                    'on': active == k, 'url': '/new/notes/?kind=' + k})
    return out


PAGE_TEXT = {
    'all': ('All Notes', 'Everything you have written, newest first.',
            'كل الملاحظات', 'كل اللي كتبتيه، الأحدث الأول.'),
    'fav': ('Favorites', 'The notes you starred.',
            'المفضلة', 'النوتات اللي علّمتي عليها نجمة.'),
    'trash': ('Trash', 'Notes you threw away. Restore them or empty the trash.',
              'السلة', 'نوتات رميتيها. رجّعيها أو فضّي السلة.'),
    'tags': ('Tags', 'Every tag you have, and how many notes sit under it.',
             'الوسوم', 'كل الوسوم اللي عندك، وكام نوتة تحت كل واحد.'),
}


@new_login_required
@ensure_csrf_cookie
def new_notes(request, mode='all'):
    """صفحات النوتات: كل الملاحظات، المفضلة، السلة — كلها من الداتابيز."""
    ensure_note_extras()
    now = timezone.now()
    base = request.user.notes.filter(archived=False)
    if mode == 'trash':
        qs = base.filter(deleted_at__isnull=False).order_by('-deleted_at')
    elif mode == 'fav':
        qs = base.filter(deleted_at__isnull=True, fav=True).order_by('-pinned', '-updated_at')
    else:
        qs = base.filter(deleted_at__isnull=True).order_by('-pinned', '-updated_at')
    q = (request.GET.get('q') or '').strip()
    if q and mode != 'trash':
        qs = qs.filter(Q(title__icontains=q) | Q(doc__html__icontains=q))
    tag = (request.GET.get('tag') or '').strip()
    if tag and mode != 'trash':
        qs = qs.filter(tags__name=tag)
    kind = (request.GET.get('kind') or '').strip()
    if kind in [k for k, _, _ in NOTE_KINDS] and mode not in ('trash', 'tags'):
        qs = qs.filter(kind=kind)
    lang = pick_lang(request)
    cards = [] if mode == 'tags' else [_note_card(n, now, lang) for n in qs.select_related('category').prefetch_related('tags')[:300]]
    title_en, sub_en, title_ar, sub_ar = PAGE_TEXT.get(mode, PAGE_TEXT['all'])
    title, sub = (title_ar, sub_ar) if lang == 'ar' else (title_en, sub_en)
    tree = [{'name': c.name, 'dot': home_data._colour(c.name, home_data.DOTS), 'open': False, 'kids': []}
            for c in request.user.categories.all().order_by('name')]
    tags = []
    if mode == 'tags':
        rows = (Tag.objects.filter(owner=request.user)
                .annotate(n=Count('notes', filter=Q(notes__deleted_at__isnull=True, notes__archived=False)))
                .order_by('name'))
        tags = [{'name': t.name, 'n': t.n, 'dot': home_data._colour(t.name, home_data.DOTS)} for t in rows]
    kind_chips = []
    if mode in ('all', 'fav'):
        kind_chips = _kind_chips(base.filter(deleted_at__isnull=True, **({'fav': True} if mode == 'fav' else {})),
                                 lang, kind)
    return render(request, 'new/notes.html', {
        'mode': mode,
        'tags': tags,
        'kind_chips': kind_chips,
        'active_kind': kind,
        'tree': tree,
        'page_title': title,
        'page_sub': sub,
        'cards': cards,
        'count': len(cards),
        'av': _asset_v('CSS/new-notes.css', 'JS/new-notes.js'),
    })


SEARCH_LIMIT = 6          # كام نتيجة تظهر في الرئيسية قبل ما نقول «شوف الباقي»


def _snippet(note, q):
    """جملة قصيرة حوالي أول مكان فيه الكلمة، من نص النوتة نفسه."""
    raw = (note.doc or {}).get('html', '') if isinstance(note.doc, dict) else ''
    text = re.sub(r'\s+', ' ', _note_text(raw)).strip()
    if not text:
        return ''
    i = text.lower().find(q.lower())
    if i < 0:
        return text[:110] + ('…' if len(text) > 110 else '')
    start = max(0, i - 40)
    end = min(len(text), i + len(q) + 60)
    out = text[start:end].strip()
    return ('…' if start else '') + out + ('…' if end < len(text) else '')


@require_http_methods(['GET'])
def new_search(request):
    """بحث حقيقي في كل نوتاتها: العنوان ونص النوتة."""
    if not request.user.is_authenticated:
        return JsonResponse({'error': 'signin'}, status=403)
    ensure_note_extras()
    lang = pick_lang(request)
    now = timezone.now()
    q = (request.GET.get('q') or '').strip()
    if not q:
        return JsonResponse({'q': '', 'total': 0, 'items': [], 'more': False})
    notes = (home_data.live_notes(request.user)
             .filter(Q(title__icontains=q) | Q(doc__html__icontains=q))
             .select_related('category').prefetch_related('tags').order_by('-updated_at'))
    total = notes.count()
    items = []
    for note in notes[:SEARCH_LIMIT]:
        cat = note.category.name if note.category_id else ''
        items.append({
            'id': note.client_id,
            'title': (note.title or '').strip() or home_data.L('Untitled note', 'نوتة بدون عنوان', lang),
            'snippet': _snippet(note, q),
            'cat': cat,
            'chip': home_data._colour(cat, home_data.CHIPS) if cat else '',
            'tone': home_data._colour(cat, home_data.TONES),
            'ago': home_data.relative_time(note.updated_at, now, lang),
        })
    return JsonResponse({'q': q, 'total': total, 'items': items, 'more': total > len(items)})


@require_http_methods(['POST'])
def new_note_action(request, client_id, action):
    """نجمة، رمي في السلة، رجوع من السلة، أو حذف نهائي — لنوتة واحدة."""
    if not request.user.is_authenticated:
        return JsonResponse({'error': 'signin'}, status=403)
    note = request.user.notes.filter(client_id=client_id).first()
    if note is None:
        return JsonResponse({'error': 'not found'}, status=404)
    if action == 'fav':
        note.fav = not note.fav
        note.save(update_fields=['fav'])
        return JsonResponse({'ok': True, 'fav': note.fav})
    if action == 'trash':
        if note.deleted_at is None:
            note.deleted_at = timezone.now()
            note.rev = (note.rev or 1) + 1
            note.save(update_fields=['deleted_at', 'rev'])
        return JsonResponse({'ok': True})
    if action == 'restore':
        note.deleted_at = None
        note.rev = (note.rev or 1) + 1
        note.save(update_fields=['deleted_at', 'rev'])
        return JsonResponse({'ok': True})
    if action == 'purge':
        note.delete()
        return JsonResponse({'ok': True})
    return JsonResponse({'error': 'unknown action'}, status=400)


@require_http_methods(['POST'])
def new_trash_empty(request):
    """تفريغ السلة: بيمسح النوتات اللي هي رمتها، وبس."""
    if not request.user.is_authenticated:
        return JsonResponse({'error': 'signin'}, status=403)
    gone = request.user.notes.filter(deleted_at__isnull=False).delete()
    return JsonResponse({'ok': True, 'removed': gone[0] if gone else 0})


@new_login_required
def new_home(request):
    """الرئيسية (صفحة ٢): كل حاجة فيها من الداتابيز الحقيقية."""
    ensure_note_extras()
    ensure_writing_table()
    return render(request, 'new/home.html',
                  {'d': home_data.home_context(request.user, lang=pick_lang(request))})


_DRAFT_READY = False


def ensure_draft_table():
    """جدول نوتات البناء الجديد بيتعمل أول مرة لوحده (مفيش صلاحية migrate من هنا)."""
    global _DRAFT_READY
    if _DRAFT_READY:
        return
    try:
        from django.db import connection
        if 'notes_draftnote' not in connection.introspection.table_names():
            with connection.schema_editor() as se:
                se.create_model(DraftNote)
            try:
                from django.db.migrations.recorder import MigrationRecorder
                MigrationRecorder(connection).record_applied('notes', '0005_draftnote')
            except Exception:
                pass
    except Exception:
        pass
    _DRAFT_READY = True


# ألوان الورق القديمة (اسم) -> أقرب لون من الخمسة الجديدة. القديم كان أسماء
# ستايلات ورق (cream/warm/wide/blank) بألوان محددة، والجديد خمس خلفيات.
OLD_PAPER_HEX = {
    'cream': '#fdf7ea',
    'wide': '#fdf7ea',
    'blank': '#fdf7ea',
    'broad': '#fdf7ea',
    'warm': '#f6e3c8',
}


def _paper_hex(note):
    """خلفية النوتة: إعدادات المحرر الجديد الأول، وبعدها الاسم القديم."""
    st = note.settings or {}
    bg = (st.get('bg') or '').strip()
    if re.match(r'^#[0-9a-fA-F]{6}$', bg):
        return bg
    style = (note.style or '').strip().lower()
    if re.match(r'^#[0-9a-fA-F]{6}$', style):
        return style
    return OLD_PAPER_HEX.get(style, '')


def _editor_ctx(request, note=None):
    """بيانات المحرر: من نوتة حقيقية في جدول النوتات، أو نوتة جديدة من البوب-أب."""
    q = request.GET
    if note is not None:
        st = note.settings or {}
        style = note.style or ''
        return {
            'title': note.title or L('Untitled note', 'نوتة بدون عنوان', pick_lang(request)),
            'cat': (note.category.name if note.category_id else '')[:60],
            'paper_hex': _paper_hex(note),
            'note_id': json.dumps(note.client_id),
            'note_html': (note.doc or {}).get('html', ''),
            'note_set': json.dumps({
                'size': st.get('size'), 'fam': st.get('fam'),
                'color': st.get('color'), 'view': st.get('view'),
                'bg': st.get('bg'), 'ink': st.get('ink') or [],
                'paper': st.get('paper') or '',
                'kind': getattr(note, 'kind', '') or 'note',
            }),
            'note_at': timezone.localtime(note.updated_at).isoformat(),
            'note_tags': json.dumps([t.name for t in note.tags.all()]),
            'note_cat': (note.category.name if note.category_id else ''),
            'note_pinned': bool(note.pinned),
            'workspaces': _workspace_names(request.user),
            'fresh': False,
        }
    title = (q.get('title') or '').strip()
    paper = (q.get('paper') or '').strip()
    if not re.match(r'^#[0-9a-fA-F]{6}$', paper):
        paper = ''
    tags = [t.strip()[:40] for t in (q.get('tags') or '').split(',') if t.strip()][:12]
    return {
        'title': (title or L('Untitled note', 'نوتة بدون عنوان', pick_lang(request)))[:120],
        'cat': (q.get('cat') or '')[:60],
        'paper_hex': paper,
        'note_id': 'null',
        'note_html': '',
        'note_set': 'null',
        'note_at': '',
        'note_tags': json.dumps(tags),
        'note_cat': (q.get('cat') or '')[:60],
        'note_pinned': False,
        'note_kind': 'note',
        'workspaces': _workspace_names(request.user),
        'fresh': bool(title),
    }


def _workspace_names(user):
    """مساحات العمل اللي تظهر في بانل إعدادات النوتة."""
    try:
        return [{'name': c.name} for c in user.categories.all().order_by('name')]
    except Exception:
        return []


@new_login_required
@ensure_csrf_cookie
def new_editor(request, note_id=None):
    """المحرر (صفحة ٤). بينفتح جديد أو بيفتح نوتة من جدول النوتات نفسه."""
    ensure_note_extras()
    note = None
    if note_id:
        note = (Note.objects.filter(owner=request.user, client_id=note_id,
                                    deleted_at__isnull=True)
                .select_related('category').first())
        if note is None:
            # لينك نوتة مش بتاعت الحساب: نقولها إن مفيش صلاحية، مش نفتح نوتة فاضية
            denied_av = _asset_v('CSS/new-theme.css', 'JS/new-theme.js')
            exists_elsewhere = Note.objects.filter(client_id=note_id).exists()
            return render(request, 'new/editor_denied.html', {
                'kind': 'other' if exists_elsewhere else 'missing',
                'av': denied_av,
            }, status=403 if exists_elsewhere else 404)
    ctx = _editor_ctx(request, note)
    ctx['langs'] = lang_icon.LANGS
    ctx['av'] = _asset_v('JS/new-editor-heartbeat.js', 'JS/new-editor-focus.js',
                             'JS/new-editor-table.js', 'CSS/new-editor-table.css',
                             'JS/new-editor-format.js', 'JS/new-editor-list.js',
                             'CSS/new-editor-list.css', 'JS/new-editor-code.js',
                             'JS/new-editor-image.js', 'CSS/new-editor-blocks.css',
                             'JS/new-editor-fonts.js', 'JS/new-editor-inline.js',
                             'JS/new-editor-history.js',
                             'JS/new-editor-outline.js',
                             'JS/new-editor-export.js', 'CSS/new-editor-export.css',
                             'JS/new-editor-draw.js', 'JS/new-editor-callout.js', 'JS/new-editor-quote.js',
                             'JS/new-editor-pdf.js', 'JS/new-editor-shapes.js',
                             'CSS/new-editor-shapes.css', 'JS/new-editor-progress.js',
                             'CSS/new-editor-progress.css', 'JS/new-editor-saveas-menu.js',
                             'assets/fonts/gf.css', 'assets/fonts/extra.css',
                             'assets/fonts/fonts-extra.css')
    return render(request, 'new/editor.html', ctx)


_NOTE_EXTRAS_READY = False


def ensure_note_extras():
    """أعمدة وجداول الوسوم وإعدادات المحرر على جدول النوتات نفسه (من غير migrate)."""
    global _NOTE_EXTRAS_READY
    if _NOTE_EXTRAS_READY:
        return
    try:
        from django.db import connection
        tables = set(connection.introspection.table_names())
        with connection.schema_editor() as se:
            if 'notes_tag' not in tables:
                se.create_model(Tag)
            if 'notes_note_tags' not in tables:
                se.create_model(Note.tags.through)
            with connection.cursor() as cur:
                cols = {c.name for c in connection.introspection.get_table_description(cur, 'notes_note')}
            if 'settings' not in cols:
                se.add_field(Note, Note._meta.get_field('settings'))
            if 'archived' not in cols:
                se.add_field(Note, Note._meta.get_field('archived'))
            if 'pinned' not in cols:
                se.add_field(Note, Note._meta.get_field('pinned'))
            if 'kind' not in cols:
                se.add_field(Note, Note._meta.get_field('kind'))
        try:
            from django.db.migrations.recorder import MigrationRecorder
            MigrationRecorder(connection).record_applied('notes', '0007_note_tags_settings')
        except Exception:
            pass
    except Exception:
        pass
    _NOTE_EXTRAS_READY = True


_WRITING_READY = False


def ensure_writing_table():
    """جدول وقت الكتابة بيتعمل أول مرة لوحده (مفيش صلاحية migrate من هنا)."""
    global _WRITING_READY
    if _WRITING_READY:
        return
    try:
        from django.db import connection
        if 'notes_writingtime' not in connection.introspection.table_names():
            with connection.schema_editor() as se:
                se.create_model(WritingTime)
            try:
                from django.db.migrations.recorder import MigrationRecorder
                MigrationRecorder(connection).record_applied('notes', '0006_writingtime')
            except Exception:
                pass
    except Exception:
        pass
    _WRITING_READY = True


@new_login_required
@require_http_methods(['POST'])
def new_heartbeat(request):
    """نبضة من المحرر: بتسجّل الوقت اللي بيتكتب فيه فعلاً، يوم بيوم.

    المحرر بيبعت كل نص دقيقة، والسيرفر بيرفض أي رقم أكبر من دقيقتين،
    عشان الرقم يفضل حقيقي.
    """
    ensure_writing_table()
    try:
        data = json.loads(request.body.decode('utf-8') or '{}')
    except Exception:
        return HttpResponseBadRequest('bad json')
    try:
        seconds = int(data.get('seconds') or 0)
    except (TypeError, ValueError):
        seconds = 0
    seconds = max(0, min(seconds, 120))
    if seconds:
        day = timezone.localdate()
        row, _ = WritingTime.objects.get_or_create(owner=request.user, day=day)
        WritingTime.objects.filter(pk=row.pk).update(seconds=F('seconds') + seconds)
    return JsonResponse({'ok': True})


@require_http_methods(['POST'])
def new_editor_save(request):
    """حفظ النوتة في جدول النوتات الحقيقي — نفس الجدول اللي فيه نوتاتها القديمة.

    بنكتب في النوتة نفسها وبنسيب أي حاجة المحرر الجديد مابيعرفهاش (زي رسم اليد)
    مكانها في المستند، فمفيش تحويل ولا إعادة كتابة لنوتة قديمة.
    """
    if not request.user.is_authenticated:
        return JsonResponse({'error': 'signin', 'login': '/new/login/?next=/new/editor/'}, status=403)
    ensure_note_extras()
    try:
        data = json.loads(request.body.decode('utf-8'))
    except Exception:
        return HttpResponseBadRequest('bad json')
    title = (data.get('title') or '').strip()[:200]
    html = (data.get('html') or '')[:2000000]
    settings = data.get('settings') if isinstance(data.get('settings'), dict) else {}
    client_id = (data.get('id') or '').strip()

    note = None
    if client_id:
        note = Note.objects.filter(owner=request.user, client_id=client_id,
                                   deleted_at__isnull=True).first()
    created = note is None
    if note is None:
        # حماية من التكرار: نفس النص في نفس اللحظة (طابور أوفلاين + حفظ تلقائي) مش نوتتين
        same = None
        if html:
            recent = (Note.objects
                      .filter(owner=request.user, deleted_at__isnull=True,
                              created_at__gte=timezone.now() - timedelta(seconds=120))
                      .order_by('-created_at')[:8])
            for cand in recent:
                if (cand.doc or {}).get('html') == html and (cand.title or '') == (title or 'Untitled note'):
                    same = cand
                    break
        if same is not None:
            note = same
            created = False
        else:
            note = Note(owner=request.user, client_id=uuid.uuid4().hex, doc={'v': 1, 'html': ''})

    doc = dict(note.doc or {})
    doc['v'] = doc.get('v') or 1
    doc['html'] = html
    note.doc = doc
    note.title = title or 'Untitled note'
    note.preview = plain_preview(html)

    st = dict(note.settings or {})
    st.update(settings)
    note.settings = st

    bg = (settings.get('bg') or '').strip()
    if (created or data.get('style_changed')) and re.match(r'^#[0-9a-fA-F]{6}$', bg):
        note.style = bg

    cat = (settings.get('cat') or '').strip()[:60]
    if cat:
        note.category, _ = Category.objects.get_or_create(owner=request.user, name=cat)

    if 'pinned' in data:
        note.pinned = bool(data.get('pinned'))
    kind = (data.get('kind') or '').strip()
    if kind in [k for k, _, _ in NOTE_KINDS]:
        note.kind = kind

    note.rev = (note.rev or 1) + 1
    note.save()

    if 'tags' in data:
        names = []
        for t in (data.get('tags') or []):
            t = str(t).strip()[:40]
            if t and t not in names:
                names.append(t)
        objs = []
        for name in names[:12]:
            tag, _ = Tag.objects.get_or_create(owner=request.user, name=name)
            objs.append(tag)
        note.tags.set(objs)

    return JsonResponse({'id': note.client_id, 'created': created,
                         'at': timezone.localtime(note.updated_at).isoformat()})


@new_login_required
def new_note(request):
    """زرار النوتة الجديدة: بيعمل نوتة حقيقية في الحساب ويفتحها."""
    if request.method != 'POST':
        return redirect('/new/')
    note = Note.objects.create(owner=request.user, client_id=uuid.uuid4().hex,
                               title='', style='cream', doc={'v': 1, 'html': ''})
    return redirect('/new/note/%s/' % note.client_id)


@new_login_required
def new_note_open(request, client_id):
    """نوتة من القائمة بتفتح في المحرر (المحرر الجديد هو الصفحة الجاية)."""
    if not request.user.notes.filter(client_id=client_id, deleted_at__isnull=True).exists():
        return redirect('/new/')
    # المحرر الجديد على /new/ مباشرة: الجذر بقى تحويل، فمينفعش نعدّي عليه
    return redirect('/new/editor/%s/' % client_id)


def new_login(request):
    nxt = _new_next(request)
    if request.user.is_authenticated:
        return redirect(nxt)
    pick = _lang_redirect(request)
    if pick:
        resp = redirect('/new/login/?next=' + quote(nxt, safe='/') if nxt != '/new/' else '/new/login/')
        resp.set_cookie('hameshi_lang', pick, max_age=31536000, samesite='Lax')
        return resp
    lang = _new_lang(request)
    with translation.override(lang):
        form = NewLoginForm(request, data=request.POST or None, lang=lang)
        if request.method == 'POST' and form.is_valid():
            login(request, form.get_user())
            return redirect(_new_next(request))
        return render(request, 'new/auth.html', {'form': form, 'mode': 'login', 'lang': lang,
                                                 'next_url': nxt if nxt != '/new/' else '', 'av': _new_asset_v()})


def new_signup(request):
    nxt = _new_next(request)
    if request.user.is_authenticated:
        return redirect(nxt)
    pick = _lang_redirect(request)
    if pick:
        resp = redirect('/new/register/?next=' + quote(nxt, safe='/') if nxt != '/new/' else '/new/register/')
        resp.set_cookie('hameshi_lang', pick, max_age=31536000, samesite='Lax')
        return resp
    lang = _new_lang(request)
    with translation.override(lang):
        form = NewSignupForm(request.POST or None, lang=lang)
        if request.method == 'POST' and form.is_valid():
            user = form.save()
            login(request, user)
            return redirect(_new_next(request))
        return render(request, 'new/auth.html', {'form': form, 'mode': 'signup', 'lang': lang,
                                                 'next_url': nxt if nxt != '/new/' else '', 'av': _new_asset_v()})


def new_logout(request):
    logout(request)
    # bye=1: العميل بيمسح نسخ الصفحات والنوتات اللي على الجهاز مع الخروج
    return redirect('/new/login/?bye=1')


def ping(request):
    """نبضة من الصفحة المفتوحة: بتقول للسيرفر المحلي إن التطبيق لسه شغال."""
    return HttpResponse(status=204)


# --- حفظ نوتة على الجهاز: ملف حقيقي في مجلد التنزيلات -------------------------
def _note_text(html):
    """Note HTML -> plain text, keeping the line breaks the writer made."""
    import re as _re
    from html import unescape as _unescape
    h = html or ''
    h = _re.sub(r'<(script|style)[^>]*>.*?</\1>', ' ', h, flags=_re.S | _re.I)
    h = _re.sub(r'<div class="code__bar".*?</div>', '', h, flags=_re.S | _re.I)
    h = _re.sub(r'<br\s*/?>', '\n', h, flags=_re.I)
    h = _re.sub(r'</(div|p|li|h[1-6]|pre|tr)>', '\n', h, flags=_re.I)
    h = _re.sub(r'<[^>]+>', '', h)
    h = _unescape(h).replace('\u200b', '')
    h = _re.sub(r'[ \t]+\n', '\n', h)
    h = _re.sub(r'\n{3,}', '\n\n', h)
    return h.strip() + '\n'


def _downloads_dir():
    """The folder a person actually looks in: Downloads on Windows, XDG on Linux."""
    import os
    from pathlib import Path
    candidates = []
    up = os.environ.get('USERPROFILE')
    if up:
        candidates.append(Path(up) / 'Downloads')
    home = Path.home()
    candidates.append(home / 'Downloads')
    xdg = os.environ.get('XDG_DOWNLOAD_DIR')
    if xdg:
        candidates.append(Path(xdg))
    for c in candidates:
        try:
            if not c.exists():
                c.mkdir(parents=True, exist_ok=True)
            if c.is_dir() and os.access(str(c), os.W_OK):
                return c
        except OSError:
            continue
    return None


def _safe_name(note):
    import re as _re
    base = (note.title or '').strip()
    if not base:
        _text = _note_text((note.doc or {}).get('html', '') if isinstance(note.doc, dict) else '')
        _first = next((ln.strip() for ln in _text.splitlines() if ln.strip()), '')
        base = ' '.join(_first.split()[:5])
    base = _re.sub(r'[\\/:*?"<>|\n\r\t]+', ' ', base)
    base = _re.sub(r'\s+', ' ', base).strip()[:60] or 'نوتة'
    return base


@login_required
@require_http_methods(['GET'])
def export_note(request, client_id):
    """Save one note as a real file.

    On the laptop copy the server writes it straight into her Downloads folder and
    answers with the file name, so the page can say where it went. On the website
    the same URL is a normal download."""
    import os
    note = Note.objects.filter(owner=request.user, client_id=client_id).first()
    if note is None:
        return JsonResponse({'error': 'not found'}, status=404)

    text = _note_text((note.doc or {}).get('html', '') if isinstance(note.doc, dict) else '')
    name = _safe_name(note)
    stamp = timezone.localtime().strftime('%Y-%m-%d')
    filename = '%s %s.txt' % (name, stamp)
    filename = filename.replace('  ', ' ')

    local = os.environ.get('HAMESHI_LOCAL_LOGIN') == '1'
    if local:
        folder = _downloads_dir()
        if folder is not None:
            try:
                target = folder / filename
                target.write_text(text, encoding='utf-8')
                return JsonResponse({'saved': True, 'where': 'downloads', 'name': target.name, 'folder': str(folder)})
            except OSError as exc:
                return JsonResponse({'saved': False, 'error': 'write failed', 'detail': str(exc)}, status=500)
        return JsonResponse({'saved': False, 'error': 'no downloads folder'}, status=500)

    resp = HttpResponse(text, content_type='text/plain; charset=utf-8')
    resp['Content-Disposition'] = "attachment; filename*=UTF-8''%s" % quote(filename)
    return resp


# ---------- استعادة كلمة السر: صفحة اللينك الموقّع ----------
_RESET_TXT = {
    'en': {
        'title': 'Choose a new password',
        'sub': 'Set a new password for your account, then sign in with it.',
        'pw1': 'New password',
        'pw2': 'Type it again',
        'btn': 'Save the new password',
        'hint': 'At least 8 characters. Something you will remember and nobody can guess.',
        'short': 'Use at least 8 characters.',
        'mismatch': "The two passwords don't match.",
        'common': 'That password is too common. Pick something less guessable.',
        'numeric': "Don't use numbers only.",
        'similar': 'That is too close to your email. Pick something else.',
        'done_t': 'The new password is saved',
        'done_s': 'Sign in with it now. This link is finished and cannot be used again.',
        'done_btn': 'Go to sign in',
        'dead_t': 'This link is finished',
        'dead_used': 'It was already used, or the password changed after it was made. Ask for a new link.',
        'dead_expired': 'It has expired. Ask for a new link.',
        'dead_bad': "This link doesn't work. Ask for a new link.",
    },
    'ar': {
        'title': 'اختاري كلمة سر جديدة',
        'sub': 'اكتبي كلمة سر جديدة لحسابك، وبعدين ادخلي بيها عادي.',
        'pw1': 'كلمة السر الجديدة',
        'pw2': 'اكتبيها تاني',
        'btn': 'احفظي كلمة السر',
        'hint': '٨ حروف على الأقل، وحاجة تفتكريها ومحدش يخمّنها.',
        'short': 'خليها ٨ حروف على الأقل.',
        'mismatch': 'كلمتين السر مش زي بعض.',
        'common': 'كلمة السر دي شائعة أوي. اختاري حاجة أصعب في التخمين.',
        'numeric': 'متخليهاش أرقام بس.',
        'similar': 'قريبة أوي من الإيميل. اختاري حاجة تانية.',
        'done_t': 'كلمة السر الجديدة اتحفظت',
        'done_s': 'ادخلي بيها دلوقتي. اللينك ده خلص ومش هيتستخدم تاني.',
        'done_btn': 'روحي للدخول',
        'dead_t': 'اللينك ده خلص',
        'dead_used': 'اتستخدم قبل كده، أو كلمة السر اتغيّرت بعد ما اتعمل. اطلبي لينك جديد.',
        'dead_expired': 'صلاحيته خلصت. اطلبي لينك جديد.',
        'dead_bad': 'اللينك ده مش شغال. اطلبي لينك جديد.',
    },
}


def _reset_err_code(exc):
    codes = set(getattr(exc, 'codes', []) or [])
    if 'password_too_short' in codes:
        return 'short'
    if 'password_entirely_numeric' in codes:
        return 'numeric'
    if 'password_too_similar' in codes:
        return 'similar'
    return 'common'


def new_reset(request, token):
    pick = _lang_redirect(request)
    if pick:
        resp = redirect(request.path)
        resp.set_cookie('hameshi_lang', pick, max_age=31536000, samesite='Lax')
        return resp
    lang = _new_lang(request)
    txt = _RESET_TXT.get(lang) or _RESET_TXT['en']
    user, info = reset_link.read_token(token)
    if user is None:
        key = {'used': 'dead_used', 'expired': 'dead_expired'}.get(info, 'dead_bad')
        return render(request, 'new/reset.html',
                      {'lang': lang, 'state': 'dead', 'txt': txt, 'msg': txt[key]}, status=410)
    err = ''
    if request.method == 'POST':
        pw1 = (request.POST.get('pw1') or '').strip()
        pw2 = (request.POST.get('pw2') or '').strip()
        if len(pw1) < 8:
            err = 'short'
        elif pw1 != pw2:
            err = 'mismatch'
        else:
            try:
                validate_password(pw1, user)
            except ValidationError as exc:
                err = _reset_err_code(exc)
        if not err:
            user.set_password(pw1)
            user.save(update_fields=['password'])
            return render(request, 'new/reset.html', {'lang': lang, 'state': 'done', 'txt': txt})
    return render(request, 'new/reset.html',
                  {'lang': lang, 'state': 'form', 'txt': txt, 'err': txt.get(err, '') if err else ''})


# ---------- API الجهاز: نوتاتها كـJSON عشان التطبيق يشتغل من غير نت ----------
def _note_json(note, with_html=False):
    st = note.settings or {}
    out = {
        'id': note.client_id,
        'title': note.title or '',
        'preview': note.preview or '',
        'kind': getattr(note, 'kind', '') or 'note',
        'fav': bool(note.fav),
        'pinned': bool(note.pinned),
        'style': note.style or '',
        'cat': (note.category.name if note.category_id else ''),
        'tags': [t.name for t in note.tags.all()],
        'at': timezone.localtime(note.updated_at).isoformat(),
        'rev': note.rev or 1,
    }
    if with_html:
        out['html'] = (note.doc or {}).get('html', '')
        out['settings'] = st
    return out


@new_login_required
def new_api_notes(request):
    """قائمة النوتات: بتتخزن على الجهاز، فالليستة تفتح من غير نت."""
    ensure_note_extras()
    qs = (request.user.notes
          .filter(deleted_at__isnull=True, archived=False)
          .select_related('category').prefetch_related('tags')
          .order_by('-updated_at')[:400])
    return JsonResponse({'notes': [_note_json(n) for n in qs],
                         'at': timezone.localtime(timezone.now()).isoformat()})


@new_login_required
def new_api_note(request, client_id):
    """نوتة واحدة كاملة: المحرر بياخدها من الجهاز لو النت مقفول."""
    ensure_note_extras()
    note = (request.user.notes
            .filter(client_id=client_id, deleted_at__isnull=True)
            .select_related('category').prefetch_related('tags').first())
    if note is None:
        return JsonResponse({'error': 'missing'}, status=404)
    return JsonResponse(_note_json(note, with_html=True))
