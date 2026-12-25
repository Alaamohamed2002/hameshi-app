# -*- coding: utf-8 -*-
"""Template tag for the two languages of the /new/ build."""

from django import template

register = template.Library()


@register.simple_tag(takes_context=True)
def t(context, en, ar):
    """{% t "Home" "الرئيسية" %} -> the string in the language being shown."""
    return ar if context.get('lang') == 'ar' else en
