from django.urls import path, include, re_path
from django.views.static import serve
from django.conf import settings
from notes import views
from notes import pwa as pwa_views

urlpatterns = [
    path('', views.root_redirect, name='app-v2'),
    path('old/', views.app_shell, name='app'),
    path('new/manifest.webmanifest', pwa_views.manifest, name='new-manifest'),
    path('new/sw.js', pwa_views.service_worker, name='new-sw'),
    path('new/pwa.js', pwa_views.client_js, name='new-pwa-js'),
    path('new/', views.new_home, name='new-home'),
    path('new/login/', views.new_login, name='new-login'),
    path('new/register/', views.new_signup, name='new-register'),
    path('new/logout/', views.new_logout, name='new-logout'),
    path('new/reset/<str:token>/', views.new_reset, name='new-reset'),
    path('new/editor/', views.new_editor, name='new-editor'),
    path('new/editor/<str:note_id>/', views.new_editor, name='new-editor-open'),
    path('new/api/save/', views.new_editor_save, name='new-editor-save'),
    path('new/api/notes/', views.new_api_notes, name='new-api-notes'),
    path('new/api/note/<str:client_id>/', views.new_api_note, name='new-api-note'),
    path('new/api/heartbeat/', views.new_heartbeat, name='new-heartbeat'),
    path('new/settings/', views.new_settings, name='new-settings'),
    path('new/api/prefs/', views.new_prefs, name='new-prefs'),
    path('new/api/search/', views.new_search, name='new-search'),
    path('new/workspaces/', views.new_workspaces, name='new-workspaces'),
    path('new/workspaces/new/', views.new_workspace_create, name='new-workspace-create'),
    path('new/workspace/<str:name>/', views.new_workspace_detail, name='new-workspace'),
    path('new/api/workspace/<int:pk>/<str:action>/', views.new_workspace_action, name='new-workspace-action'),
    path('new/notes/', views.new_notes, {'mode': 'all'}, name='new-notes'),
    path('new/favorites/', views.new_notes, {'mode': 'fav'}, name='new-favorites'),
    path('new/trash/', views.new_notes, {'mode': 'trash'}, name='new-trash'),
    path('new/tags/', views.new_notes, {'mode': 'tags'}, name='new-tags'),
    path('new/api/note/<str:client_id>/<str:action>/', views.new_note_action, name='new-note-action'),
    path('new/api/trash/empty/', views.new_trash_empty, name='new-trash-empty'),
    path('new/note/new/', views.new_note, name='new-note'),
    path('new/note/<str:client_id>/', views.new_note_open, name='new-note-open'),
    path('sw-v2.js', views.v2_service_worker, name='v2-sw'),
    re_path(r'^v2/?(?P<rest>.*)$', views.v2_redirect, name='v2-redirect'),
    path('accounts/', include('notes.auth_urls')),
    path('api/', include('notes.urls')),
    # لازم يكونوا على الجذر: المتصفح بيثبّت التطبيق من المانيفست، وعامل الخدمة بيمسك الموقع كله
    path('manifest.webmanifest', views.manifest_view, name='manifest'),
    path('sw.js', views.service_worker, name='service-worker'),
    # in development the app's own files are served straight from web/; with DEBUG off WhiteNoise
    # serves the collected copies, so nothing here depends on DEBUG being on
    re_path(r'^(?P<path>(CSS|JS|assets|vendor)/.*)$', serve, {'document_root': settings.WEB_DIR}),
]
