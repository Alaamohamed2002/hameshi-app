from django.urls import path
from . import views
urlpatterns = [
    path('me/', views.me, name='me'),
    path('ping/', views.ping, name='ping'),
    path('categories/', views.categories_api, name='categories-api'),
    path('categories/<int:pk>/', views.category_detail, name='category-detail'),
    path('export/', views.export_notes, name='export-notes'),
    path('import/', views.new_import, name='new-import'),
    path('notes/', views.notes_api, name='notes-api'),
    path('notes/<str:client_id>/', views.note_detail, name='note-detail'),
    path('notes/<str:client_id>/save/', views.export_note, name='note-save'),
]
