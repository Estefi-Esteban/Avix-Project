from django.urls import path
from . import views

urlpatterns = [
    path('', views.index, name='index'),
    path('dashboard/', views.dashboard_view, name='dashboard'),
    path('chat/', views.chat, name='chat'),
    path('login_user/', views.login_user, name='login'),
    path("logout_user/", views.logout_user, name="logout"),
    path('create_user/', views.create_user, name='create_user'),
    path('users/list/', views.list_users, name='list_users'),
    path('users/<int:user_id>/preferences/', views.set_preferences, name='set_preferences'),
    path('users/<int:user_id>/preferences/get/', views.get_preferences, name='get_preferences'),
    path("get_current_user/", views.get_current_user, name="get_current_user"),
    path('get_user_info/', views.get_user_info, name='get_user_info'),
    path('start-session/', views.start_session, name='start_session'),
    path('end-session/<int:session_id>/', views.end_session, name='end_session'),

    path('create_disability_type/', views.create_disability_type, name='create_disability_type'),
    path('get_disability_types/', views.get_disability_types, name='get_disability_types'),
    
    path('create/conversation/', views.create_conversation),
    path('get/conversations/<int:user_id>/', views.get_conversations_by_user),
    path('get/conversation/<int:conversation_id>/', views.get_conversation_by_id),
    path('actualizar/conversacion/<int:id>/', views.actualizar_conversacion),
    path('update/title/<int:id>/', views.update_title , name='actualizar_titulo_conversacion'),

    path('save_exercise/', views.save_exercise, name='save_exercise'),
    path('download_pdf/<int:exercise_id>/', views.download_pdf, name='download_pdf'),

    path('save_weekly_activity/', views.save_weekly_activity, name='save_weekly_activity'),
    path('get_weekly_activity/', views.get_weekly_activity, name='get_weekly_activity')

]
