# -*- coding: utf-8 -*-
"""What every /new/ template needs to know about the language."""

from .i18n import dir_for
from .i18n_strings import AR


def ui(request):
    from .views import pick_lang          # imported late: views imports this module's helpers
    lang = pick_lang(request)
    # English source text -> Arabic, for strings JavaScript writes after load.
    return {
        'lang': lang,
        'is_ar': lang == 'ar',
        'dir': dir_for(lang),
        'HT': AR if lang == 'ar' else {},
    }
