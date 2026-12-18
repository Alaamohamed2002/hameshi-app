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
from django.utils import translation
from .models import Note, Category, plain_preview


def static_version():
    """A stamp that changes on every deploy, so a phone never runs a cached bundle."""
    newest = 0
    for rel in ('index.html', 'CSS/main.css', 'JS/app.js', 'JS/sync.js', 'JS/scene.js'):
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
        return JsonResponse({'notes': [n.summary() for n in request.user.notes.all()]})

    try:
        data = json.loads(request.body.decode('utf-8'))
    except Exception:
        return HttpResponseBadRequest('bad json')

    cid = (data.get('client_id') or '').strip()[:40]
    if not cid:
        return HttpResponseBadRequest('client_id required')

    cat_name = (data.get('category') or '').strip()[:60]
    doc = data.get('doc')
    if not isinstance(doc, dict):
        return HttpResponseBadRequest('doc must be an object')

    with transaction.atomic():
        note = Note.objects.select_for_update().filter(owner=request.user, client_id=cid).first()
        if note is None:
            note = Note(owner=request.user, client_id=cid, rev=1)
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
        note.delete()
        return JsonResponse({'deleted': True})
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
