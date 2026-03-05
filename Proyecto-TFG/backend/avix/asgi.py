# my_project/asgi.py
import os
from django.core.asgi import get_asgi_application
from channels.routing import ProtocolTypeRouter, URLRouter
from channels.auth import AuthMiddlewareStack
from chatapp import routing  # Importa el archivo routing.py de tu aplicación

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'avix.settings')

application = ProtocolTypeRouter({
    "http": get_asgi_application(),  # Para manejar solicitudes HTTP
    "websocket": # Para manejar WebSockets
        URLRouter(
            routing.websocket_urlpatterns  # Configura las URLs de WebSocket
        )
    
})
