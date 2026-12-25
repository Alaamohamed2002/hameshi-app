"""بيانات الصفحة الرئيسية.

كل رقم وكل سطر في الصفحة بيتبني هنا من الداتابيز الحقيقية: نوتاتها هي،
المساحات اللي عندها هي، والمفضلة من علامة المفضلة على النوتة نفسها.
مفيش أي قيمة ثابتة في القالب.
"""
from datetime import timedelta

from django.db.models import Count, Q
from django.utils import timezone

from .models import Category, Note, Tag, WritingTime

# ألوان التصميم: بنختار لون ثابت لكل تصنيف عشان ما يتغيّرش كل مرة تفتح الصفحة
CHIPS = ('lav', 'grn', 'pnk')
TONES = ('blue', 'orange', 'green')
DOTS = ('orange', 'rose', 'violet', 'green', 'gray')

# ألوان الورق دي اختيارات تصميم (مش بيانات)، فمكانها هنا
PAPERS = (
    {'id': 'cream', 'label': 'Cream', 'hex': '#fffaf0'},
    {'id': 'yellow', 'label': 'Soft yellow', 'hex': '#fbe7ab'},
    {'id': 'pink', 'label': 'Pink', 'hex': '#f9d9e3'},
    {'id': 'green', 'label': 'Green', 'hex': '#d9e9c9'},
    {'id': 'blue', 'label': 'Blue', 'hex': '#d3e4f5'},
)


def display_name(user):
    """الاسم اللي في الترحيب: الاسم المسجّل، وإلا الاسم اللي في الإعدادات.
    ممنوع يرجع للإيميل أو اسم المستخدم."""
    full = (user.get_full_name() or '').strip()
    if full:
        return full.split()[0]
    try:
        from .models import UserPref
        row = UserPref.objects.filter(owner=user).first()
        nm = ((row.data or {}).get('name') or '').strip() if row else ''
    except Exception:
        nm = ''
    return nm[:40]


def greeting_word(now=None):
    """صباح/بعد الضهر/مساء — من ساعة المكان اللي هي فيه."""
    hour = timezone.localtime(now or timezone.now()).hour
    if hour < 12:
        return 'Good Morning'
    if hour < 17:
        return 'Good Afternoon'
    return 'Good Evening'


def relative_time(dt, now=None):
    """آخر تعديل بكلام: من دقيقة لشهر."""
    now = now or timezone.now()
    secs = max(1, int((now - dt).total_seconds()))
    if secs < 60:
        return 'Just now'
    mins = secs // 60
    if mins < 60:
        return '%d minute%s ago' % (mins, '' if mins == 1 else 's')
    hours = mins // 60
    if hours < 24:
        return '%d hour%s ago' % (hours, '' if hours == 1 else 's')
    days = hours // 24
    if days == 1:
        return 'Yesterday'
    if days < 7:
        return '%d days ago' % days
    if days < 30:
        weeks = days // 7
        return 'A week ago' if weeks == 1 else '%d weeks ago' % weeks
    return timezone.localtime(dt).strftime('%d %b %Y')


def _colour(name, palette):
    """لون ثابت لنفس الاسم."""
    return palette[sum(ord(c) for c in (name or '')) % len(palette)]


def week_start(now=None):
    """أول الأسبوع: الاتنين."""
    today = timezone.localdate(now)
    return today - timedelta(days=today.weekday())


def week_seconds(user, now=None):
    """مجموع وقت الكتابة المسجّل من المحرر في الأسبوع الحالي."""
    start = week_start(now)
    rows = WritingTime.objects.filter(owner=user, day__gte=start,
                                      day__lte=start + timedelta(days=6))
    return sum(row.seconds for row in rows)


def human_duration(seconds):
    """ثواني -> '2h 15m' زي التصميم."""
    minutes = int(seconds) // 60
    if minutes < 60:
        return '%dm' % minutes
    return '%dh %dm' % (minutes // 60, minutes % 60)


def live_notes(user):
    """نوتاتها الحقيقية: مش في السلة ومش مؤرشفة."""
    return Note.objects.filter(owner=user, deleted_at__isnull=True, archived=False)


def home_context(user, now=None):
    """الشكل اللي القالب بيقراه — نفس مفاتيح التصميم بالظبط."""
    now = now or timezone.now()
    notes = live_notes(user)
    workspaces = list(
        Category.objects.filter(owner=user)
        .annotate(note_count=Count('notes', filter=Q(notes__deleted_at__isnull=True)))
        .order_by('name')
    )

    recent = []
    for note in notes.select_related('category').order_by('-updated_at')[:4]:
        cat = note.category.name if note.category_id else ''
        recent.append({
            'id': note.client_id,
            'title': note.title or 'Untitled note',
            'cat': cat,
            'chip': _colour(cat, CHIPS) if cat else '',
            'ago': relative_time(note.updated_at, now),
            'tone': _colour(cat, TONES),
        })

    tree = [{'name': w.name, 'dot': _colour(w.name, DOTS), 'open': i == 0, 'kids': []}
            for i, w in enumerate(workspaces)]

    name = display_name(user)
    return {
        'name': name,
        'initial': (name[:1] or 'H').upper(),
        'greeting': greeting_word(now),
        'sub': "Let's make today productive.",
        'stats': [
            {'icon': 'doc', 'tone': 'orange', 'value': str(notes.count()), 'label': 'Total Notes'},
            {'icon': 'folder', 'tone': 'amber', 'value': str(len(workspaces)), 'label': 'Workspaces'},
            {'icon': 'heart', 'tone': 'red', 'value': str(notes.filter(fav=True).count()), 'label': 'Favorites'},
            {'icon': 'clock', 'tone': 'blue', 'value': human_duration(week_seconds(user, now)), 'label': 'This Week'},
        ],
        'recent': recent,
        'tree': tree,
        'workspaces': [{'name': w.name, 'count': w.note_count} for w in workspaces],
        'modal': {
            'workspaces': [{'name': w.name, 'dot': _colour(w.name, DOTS)} for w in workspaces],
            'categories': [{'name': w.name, 'chip': _colour(w.name, CHIPS)} for w in workspaces],
            'tags': [t.name for t in Tag.objects.filter(owner=user).order_by('name')[:12]],
            'papers': PAPERS,
        },
    }
