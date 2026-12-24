import json
from django.contrib.auth import login, logout
from django.contrib.auth.forms import UserCreationForm, AuthenticationForm
from django.contrib.auth.decorators import login_required
from django.conf import settings
from django.http import HttpResponse, JsonResponse, HttpResponseBadRequest
from django.shortcuts import render, redirect
from django.views.decorators.csrf import ensure_csrf_cookie
from django.views.decorators.http import require_http_methods
from django.db import transaction
from django.utils import timezone
from django.utils import translation
from urllib.parse import quote
from .models import Note, Category, plain_preview


def static_version():
    """A stamp that changes on every deploy, so a phone never runs a cached bundle."""
    newest = 0
    for rel in ('index.html', 'CSS/main.css', 'CSS/pwa.css', 'CSS/redesign.css',
                'assets/fonts/fonts-extra.css', 'JS/app.js', 'JS/export.js', 'JS/sync.js', 'JS/scene.js',
                'JS/pwa.js', 'JS/redesign.js', 'JS/sidepanel.js', 'manifest.webmanifest', 'sw.js'):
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


@login_required
@ensure_csrf_cookie
def app_shell_v2(request):
    """v2: the same notes and the same account, a different shell. v1 stays where it is."""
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


def ui_lang(request):
    """The language she picked, kept in a cookie so the server can render the
    auth screens (and Django's own form errors) in the same language."""
    return 'en' if request.COOKIES.get('hameshi_lang') == 'en' else 'ar'


def signup(request):
    if request.user.is_authenticated:
        return redirect('app')
    lang = ui_lang(request)
    with translation.override(lang):
        form = UserCreationForm(request.POST or None)
        if request.method == 'POST' and form.is_valid():
            user = form.save()
            login(request, user)
            return redirect('app')
        return render(request, 'auth.html', {'form': form, 'mode': 'signup', 'lang': lang})


def login_view(request):
    if request.user.is_authenticated:
        return redirect('app')
    lang = ui_lang(request)
    with translation.override(lang):
        form = AuthenticationForm(request, data=request.POST or None)
        if request.method == 'POST' and form.is_valid():
            login(request, form.get_user())
            return redirect('app')
        return render(request, 'auth.html', {'form': form, 'mode': 'login', 'lang': lang})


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
        'notes': [n.full() for n in request.user.notes.filter(deleted_at__isnull=True)],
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
    # الخدمة دي لازم تخدم من الجذر عشان تتحكم في كل صفحات التطبيق
    return _web_file('sw.js', 'text/javascript; charset=utf-8', {'Service-Worker-Allowed': '/'})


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
