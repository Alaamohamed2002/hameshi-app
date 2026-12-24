from django.urls import path, include, re_path
from django.views.static import serve
from django.conf import settings
from notes import views

urlpatterns = [
    path('', views.app_shell, name='app'),
    path('v2/', views.app_shell_v2, name='app-v2'),
    path('accounts/', include('notes.auth_urls')),
    path('api/', include('notes.urls')),
    # لازم يكونوا على الجذر: المتصفح بيثبّت التطبيق من المانيفست، وعامل الخدمة بيمسك الموقع كله
    path('manifest.webmanifest', views.manifest_view, name='manifest'),
    path('sw.js', views.service_worker, name='service-worker'),
    # in development the app's own files are served straight from web/; with DEBUG off WhiteNoise
    # serves the collected copies, so nothing here depends on DEBUG being on
    re_path(r'^(?P<path>(CSS|JS|assets|vendor)/.*)$', serve, {'document_root': settings.WEB_DIR}),
]
