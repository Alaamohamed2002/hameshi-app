import re
from django.conf import settings
from django.db import models


def plain_preview(html, limit=160):
    """Plain text for the list screen: no tags, no styles, one line."""
    text = re.sub(r'<(script|style)[^>]*>.*?</\\1>', ' ', html or '', flags=re.S | re.I)
    text = re.sub(r'<[^>]+>', ' ', text)
    text = (text.replace('&nbsp;', ' ').replace('&amp;', '&')
                .replace('&lt;', '<').replace('&gt;', '>').replace('&quot;', '"').replace('&#39;', "'"))
    text = re.sub(r'\\s+', ' ', text).strip()
    return text[:limit]


class Category(models.Model):
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='categories')
    name = models.CharField(max_length=60)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('owner', 'name')
        ordering = ['name']

    def __str__(self):
        return self.name


class Tag(models.Model):
    """وسم على نوتة: اسم واحد لكل حساب، وبيتشارك بين النوتات."""
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='tags')
    name = models.CharField(max_length=40)

    class Meta:
        unique_together = ('owner', 'name')
        ordering = ['name']

    def __str__(self):
        return self.name


class Note(models.Model):
    """One note. The editor's document is stored whole, as JSON, never flattened."""

    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='notes')
    client_id = models.CharField(max_length=40)
    title = models.CharField(max_length=200, blank=True, default='')
    style = models.CharField(max_length=20, blank=True, default='cream')
    # {"v": 1, "html": "...", "ink": [{"w": 2.6, "pts": [[x, y], ...]}], "margin": "..."}
    doc = models.JSONField(default=dict)
    fav = models.BooleanField(default=False)
    # تثبيت النوتة فوق في الرئيسية وكل الملاحظات
    pinned = models.BooleanField(default=False)
    # نوع النوتة: note / task / idea / ref
    kind = models.CharField(max_length=16, default='note', blank=True)
    preview = models.CharField(max_length=200, blank=True, default='')
    # a note never disappears with its category: deleting one leaves the note uncategorised
    category = models.ForeignKey(Category, null=True, blank=True, on_delete=models.SET_NULL, related_name='notes')
    rev = models.PositiveIntegerField(default=1)
    # أرشفة: النوتة تفضل في الداتابيز زي ما هي، بس البناء الجديد ما يشوفهاش
    archived = models.BooleanField(default=False)
    settings = models.JSONField(default=dict, blank=True)
    tags = models.ManyToManyField(Tag, blank=True, related_name='notes')
    # a deleted note stays as a tombstone: a stale copy on another device must never
    # be able to push it back to life
    deleted_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ('owner', 'client_id')
        ordering = ['-updated_at']
        indexes = [models.Index(fields=['owner', '-updated_at'])]

    def save(self, *args, **kwargs):
        if not self.preview:
            self.preview = plain_preview((self.doc or {}).get('html', ''))
        super().save(*args, **kwargs)

    def summary(self):
        """What the list screen gets: no document, so her slow connection is not dragged."""
        return {
            'id': self.client_id,
            'title': self.title,
            'preview': self.preview,
            'style': self.style,
            'category': self.category.name if self.category_id else '',
            'fav': self.fav,
            'rev': self.rev,
            'at': int(self.updated_at.timestamp() * 1000),
        }

    def full(self):
        return {
            'id': self.client_id,
            'title': self.title,
            'style': self.style,
            'category': self.category.name if self.category_id else '',
            'fav': self.fav,
            'doc': self.doc,
            'rev': self.rev,
            'created_at': int(self.created_at.timestamp() * 1000),
            'at': int(self.updated_at.timestamp() * 1000),
        }

    def full_export(self):
        """كل حاجة في النوتة، للتصدير والاستيراد: مش بس اللي المحرر محتاجه."""
        return {
            'id': self.client_id,
            'title': self.title,
            'style': self.style,
            'category': self.category.name if self.category_id else '',
            'tags': [t.name for t in self.tags.all()],
            'kind': self.kind or 'note',
            'fav': self.fav,
            'pinned': self.pinned,
            'settings': self.settings or {},
            'doc': self.doc or {},
            'rev': self.rev,
            'created_at': int(self.created_at.timestamp() * 1000),
            'at': int(self.updated_at.timestamp() * 1000),
        }

    def __str__(self):
        return f'{self.title or "(بلا عنوان)"} — {self.owner}'


def _ensure_fav_column():
    """The live database predates this column and there is no shell on the server to
    run a migration by hand, so the column is added once, additively, when the app
    loads: a boolean with a default, so no existing row is rewritten. Idempotent."""
    from django.db import connection
    try:
        with connection.cursor() as c:
            cols = [r[1] for r in c.execute('PRAGMA table_info(notes_note)').fetchall()]
            if cols and 'fav' not in cols:
                c.execute('ALTER TABLE notes_note ADD COLUMN fav bool NOT NULL DEFAULT 0')
                c.execute("INSERT OR IGNORE INTO django_migrations (app, name, applied) VALUES ('notes','0004_note_fav', datetime('now'))")
    except Exception:
        pass


_ensure_fav_column()


class DraftNote(models.Model):
    """نوتات البناء الجديد (/new/) — جدول منفصل تمامًا، مش بيتقرب من Note القديمة."""

    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='drafts')
    title = models.CharField(max_length=200, blank=True, default='')
    html = models.TextField(blank=True, default='')
    settings = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-updated_at']

    def __str__(self):
        return self.title or 'Untitled note'

class WritingTime(models.Model):
    """الوقت اللي اتكتب فيه فعلاً: صف واحد لكل يوم، وبيزيد من نبضة المحرر."""

    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE,
                              related_name='writing_days')
    day = models.DateField()
    seconds = models.PositiveIntegerField(default=0)

    class Meta:
        unique_together = ('owner', 'day')
        ordering = ['-day']

    def __str__(self):
        return '%s %s' % (self.day, self.seconds)


class UserPref(models.Model):
    """اختياراتها في الإعدادات: الوضع، لون التمييز، ومفاتيح المحرر — صف لكل حساب."""

    owner = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE,
                                 related_name='prefs')
    data = models.JSONField(default=dict, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return 'prefs %s' % self.owner_id
