import json
from channels.generic.websocket import AsyncWebsocketConsumer
from .models import UserSession
from datetime import datetime, timedelta
from sqlalchemy.orm import Session
from .db import engine
import asyncio


def get_monday(date: datetime) -> datetime:
    """
    Devuelve el lunes de la semana en la que cae 'date'.
    """
    return date - timedelta(days=date.weekday())

class UserSessionConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        await self.accept()
        print("✅ WebSocket conectado!")  # Depuración

        # Crear una tarea para enviar actualizaciones periódicas
        self.update_task = asyncio.create_task(self.send_periodic_updates())

    async def disconnect(self, close_code):
        print(f"⚠️ WebSocket desconectado con código: {close_code}")

        # Cancelar la tarea de actualización periódica al desconectar
        if hasattr(self, "update_task"):
            self.update_task.cancel()

    async def receive(self, text_data):
        data = json.loads(text_data)
        command = data.get('command')

        if command == "get_activity":
            activity_data = self.get_activity_data()
            await self.send(text_data=json.dumps({
                "activityData": activity_data
            }))

        elif command == "update_activity":
            print("📌 Actividad actualizada!")  # Depuración

    def get_activity_data(self):
        today = datetime.utcnow()
        monday = get_monday(today).date()
        sunday = monday + timedelta(days=6)

        with Session(engine) as session:
            records = session.query(UserSession).filter(
                UserSession.start_time >= monday,
                UserSession.start_time <= sunday
            ).all()

        activity_data = {
            'Lunes': 0,
            'Martes': 0,
            'Miércoles': 0,
            'Jueves': 0,
            'Viernes': 0,
            'Sábado': 0,
            'Domingo': 0
        }

        days_translation = {
            'Monday': 'Lunes',
            'Tuesday': 'Martes',
            'Wednesday': 'Miércoles',
            'Thursday': 'Jueves',
            'Friday': 'Viernes',
            'Saturday': 'Sábado',
            'Sunday': 'Domingo'
        }

        for record in records:
            if record.end_time:
                duration = record.end_time - record.start_time
            else:
                duration = datetime.utcnow() - record.start_time

            minutes = duration.total_seconds() / 60

            day_of_week = record.start_time.strftime('%A')
            translated_day = days_translation.get(day_of_week, 'Jueves')

            if translated_day in activity_data:
                activity_data[translated_day] += minutes

        return activity_data

    async def send_periodic_updates(self):
        try:
            while True:
                activity_data = self.get_activity_data()
                print(f"📩 Enviando datos al WebSocket: {activity_data}")  # Depuración

                # Enviar datos al cliente
                await self.send(text_data=json.dumps({"activityData": activity_data}))
                
                # Esperar 10 segundos antes del próximo envío
                await asyncio.sleep(10)

        except asyncio.CancelledError:
            print("🔴 Tarea de actualización periódica cancelada")
