from django.urls import path
from . import views
urlpatterns = [
    path('me/', views.me, name='me'),
    path('categories/', views.categories_api, name='categories-api'),
    path('categories/<int:pk>/', views.category_detail, name='category-detail'),
    path('notes/', views.notes_api, name='notes-api'),
    path('notes/<str:client_id>/', views.note_detail, name='note-detail'),
]
