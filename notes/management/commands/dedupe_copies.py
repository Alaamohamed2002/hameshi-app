"""Look at the «— نسخة» rows the conflict loop left behind, and remove extras only when they are identical.

Dry run by default. A group is deleted only if every row in it has the same document,
byte for byte (sha256 of the stored doc JSON). If anything differs, nothing is deleted
and the command lists what differs.
"""
import hashlib
import json

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand

from notes.models import Note

MARKS = ('— نسخة', 'نسخة', 'Copy')


def base_title(title):
    t = (title or '').strip()
    for m in MARKS:
        if t.endswith(m):
            return t[:-len(m)].strip(), True
        if t == m:
            return '', True
    return t, False


def doc_hash(note):
    return hashlib.sha256(json.dumps(note.doc or {}, sort_keys=True, ensure_ascii=False).encode('utf-8')).hexdigest()


class Command(BaseCommand):
    help = 'Report «— نسخة» copies; delete the extras only when they are byte-identical (dry run by default)'

    def add_arguments(self, parser):
        parser.add_argument('--apply', action='store_true', help='delete the extra copies when they are identical')
        parser.add_argument('--user', default='', help='only this username')

    def handle(self, *args, **opts):
        User = get_user_model()
        users = User.objects.all()
        if opts['user']:
            users = users.filter(username=opts['user'])
        removed = 0
        for user in users:
            notes = list(Note.objects.filter(owner=user).order_by('created_at'))
            groups = {}
            for n in notes:
                base, is_copy = base_title(n.title)
                if is_copy:
                    groups.setdefault(base, []).append(n)
            for base, copies in groups.items():
                originals = [n for n in notes if (n.title or '').strip() == base and n not in copies]
                group = originals + copies
                hashes = {doc_hash(n) for n in group}
                self.stdout.write('%s · base %r · %d rows (%d original, %d copies)'
                                  % (user.username, base, len(group), len(originals), len(copies)))
                for n in group:
                    self.stdout.write('   %s  %s  %s  %s  doc %d bytes  sha %s  %r'
                                      % (n.id, n.client_id, n.updated_at.strftime('%Y-%m-%d %H:%M:%S'),
                                         'original' if n in originals else 'copy',
                                         len(json.dumps(n.doc or {}, ensure_ascii=False)), doc_hash(n)[:12],
                                         (n.preview or '')[:60]))
                if len(hashes) > 1:
                    self.stdout.write('   NOT identical: %d different documents, nothing deleted' % len(hashes))
                    continue
                self.stdout.write('   identical: one document in %d rows' % len(group))
                if not opts['apply']:
                    continue
                keep = max(group, key=lambda n: n.updated_at)
                self.stdout.write('   keeping %s (%s)' % (keep.id, keep.title or '(no title)'))
                for n in group:
                    if n.id != keep.id:
                        n.delete()
                        removed += 1
        self.stdout.write('%d row%s removed%s' % (removed, '' if removed == 1 else 's',
                                                 '' if opts['apply'] else ' (dry run, nothing deleted)'))
