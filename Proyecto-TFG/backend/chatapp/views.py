import bcrypt
from django.contrib.auth import logout, login
from django.contrib.auth.decorators import login_required
from django.utils import timezone
from django.shortcuts import render, HttpResponse, redirect
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from .models import Base, User, UserPreference, DisabilityType, Conversation, Session, UserSession, Message, Exercise, File, UserWeeklyActivity
from .db import SessionLocal, engine
import json
from datetime import datetime
import uuid
from datetime import datetime, timedelta
import os
import pdfkit
import shutil
import redis
import logging

logger = logging.getLogger(__name__)

redis_client = redis.Redis()


Base.metadata.create_all(bind=engine)

def index(request):
    return render(request, 'index.html')

def dashboard_view(request):
    db = SessionLocal()
    session_token = request.COOKIES.get('session_token')
    user = None

    if session_token:
        session = db.query(Session).filter(Session.session_token == session_token).first()
        if session and session.expires_at > datetime.utcnow():
            user = db.query(User).filter(User.id == session.user_id).first()

    if not user:
        db.close()
        return redirect('index')  # <- Redirige a la página principal si no hay sesión válida

    ejercicios = db.query(Exercise).filter(Exercise.user_id == user.id).all()
    today = timezone.localdate()
    db.close()
    return render(request, 'dashboard.html', {'hoy': today, 'ejercicios': ejercicios, 'user': user})


def chat(request):
    db = SessionLocal()
    session_token = request.COOKIES.get('session_token')
    user = None

    if session_token:
        session = db.query(Session).filter(Session.session_token == session_token).first()
        if session and session.expires_at > datetime.utcnow():
            user = db.query(User).filter(User.id == session.user_id).first()

    db.close()
    if not user:
        return redirect('index')

    return render(request, 'interfaz.html', {'user': user})


@csrf_exempt
def get_current_user(request):
    """Devuelve el nombre de usuario usando el session_token"""
    db = SessionLocal()

    # Obtener el token del header
    session_token = request.headers.get('Authorization')

    if not session_token:
        return JsonResponse({'error': 'Token no proporcionado'}, status=400)

    try:
        session = db.query(Session).filter(Session.session_token == session_token).first()

        if session and session.expires_at > datetime.utcnow():
            user = db.query(User).filter(User.id == session.user_id).first()
            if user:
                return JsonResponse({'username': user.username, 'user_id': user.id}, status=200)

        return JsonResponse({'error': 'Sesión no válida o expirada'}, status=400)

    except Exception as e:
        print("Error al obtener usuario:", e)
        return JsonResponse({'error': 'Error en el servidor'}, status=500)

    finally:
        db.close()


@csrf_exempt
def logout_user(request):
    db = SessionLocal()
    # Obtener el token del header
    session_token = request.headers.get('Authorization')

    if not session_token:
        return JsonResponse({'error': 'Token no proporcionado'}, status=400)

    try:
        session = db.query(Session).filter(Session.session_token == session_token).first()

        if session:
            db.delete(session)
            db.commit()
            return JsonResponse({'message': 'Sesión cerrada correctamente'}, status=200)

        return JsonResponse({'error': 'Sesión no válida'}, status=400)

    except Exception as e:
        print("Error al cerrar sesión:", e)
        return JsonResponse({'error': 'Error en el servidor'}, status=500)

    finally:
        db.close()
    

@csrf_exempt
def login_user(request):
    db = SessionLocal()

    if request.method == 'POST':
        try:
            data = json.loads(request.body)
            email = data.get('email')
            password = data.get('password')

            user = db.query(User).filter(User.email == email).first()

            if user and bcrypt.checkpw(password.encode('utf-8'), user.password_hash.encode('utf-8')):
                # Generar un token de sesión único
                session_token = str(uuid.uuid4())
                expires_at = datetime.utcnow() + timedelta(hours=2)  # Sesión válida por 2 horas

                # Crear la sesión
                new_session = Session(
                    user_id=user.id,
                    session_token=session_token,
                    created_at=datetime.utcnow(),
                    expires_at=expires_at
                )
                db.add(new_session)
                db.commit()

                return JsonResponse({
                    'message': 'Inicio de sesión exitoso',
                    'username': user.username,
                    'session_token': session_token,
                    'user_id': user.id
                }, status=200)

            return JsonResponse({'error': 'Credenciales incorrectas'}, status=400)

        except json.JSONDecodeError:
            return JsonResponse({'error': 'Datos JSON inválidos'}, status=400)

        finally:
            db.close()

    return JsonResponse({'error': 'Método no permitido'}, status=405)

# Endpoint para obtener la información del usuario usando el session_token
@csrf_exempt
def get_user_info(request):
    db = SessionLocal()
    
    if request.method == 'POST':
        try:
            data = json.loads(request.body)
            session_token = data.get('session_token')

            # Verificar el token
            session = db.query(Session).filter(Session.session_token == session_token).first()

            if session and session.expires_at > datetime.utcnow():
                user = db.query(User).filter(User.id == session.user_id).first()
                if user:
                    return JsonResponse({'username': user.username}, status=200)

            return JsonResponse({'error': 'Sesión no válida o expirada'}, status=400)

        except json.JSONDecodeError:
            return JsonResponse({'error': 'Datos JSON inválidos'}, status=400)

        finally:
            db.close()

    return JsonResponse({'error': 'Método no permitido'}, status=405)

@csrf_exempt
def create_user(request):
    db = SessionLocal()

    if request.method != 'POST':
        return JsonResponse({'error': 'Método no permitido'}, status=405)

    try:
        data = json.loads(request.body)
    except json.JSONDecodeError:
        return JsonResponse({'error': 'Datos JSON inválidos'}, status=400)

    required_fields = ['username', 'email', 'password']
    for field in required_fields:
        if not data.get(field):
            return JsonResponse({'error': f'El campo {field} es requerido'}, status=400)

    disability_type_id = data.get('disability_type_id')
    custom_disability_type = data.get('custom_disability')

    # Crear tipo de discapacidad personalizado si se proporcionó
    if not disability_type_id and custom_disability_type:
        existing_type = db.query(DisabilityType).filter(
            DisabilityType.type_name == custom_disability_type
        ).first()

        if not existing_type:
            new_type = DisabilityType(
                type_name=custom_disability_type,
                description="Descripción personalizada"
            )
            db.add(new_type)
            db.commit()
            db.refresh(new_type)
            disability_type_id = new_type.id
        else:
            disability_type_id = existing_type.id

    # Verificar si el email ya existe
    if db.query(User).filter(User.email == data['email']).first():
        db.close()
        return JsonResponse({'error': 'Este correo ya está registrado'}, status=400)

    # Hashear la contraseña
    hashed_password = bcrypt.hashpw(data['password'].encode('utf-8'), bcrypt.gensalt())

    # Crear el usuario
    new_user = User(
        username=data['username'],
        email=data['email'],
        password_hash=hashed_password.decode('utf-8'),
        disability_type_id=disability_type_id
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    # 🔐 Crear sesión automáticamente con uuid.uuid4()
    session_token = str(uuid.uuid4())
    expiration = datetime.utcnow() + timedelta(days=7)  # 7 días de sesión

    new_session = Session(
        user_id=new_user.id,
        session_token=session_token,
        created_at=datetime.utcnow(),
        expires_at=expiration
    )
    db.add(new_session)
    db.commit()
    db.refresh(new_session)  # 👈 Asegurar que la sesión está accesible

    print(f"Sesión creada para {new_user.username}: {session_token}")  # ✅ Verificar que el token se genera bien

    # 🟢 Enviar datos al frontend antes de cerrar la conexión
    response = JsonResponse({
        'message': 'Usuario creado exitosamente',
        'username': new_user.username,
        'user_id': new_user.id,
        'session_token': session_token
    }, status=201)

    db.close()  # 👈 Ahora cerramos la conexión después de enviar la respuesta

    return response


def list_users(request):
    if request.method != 'GET':
        return JsonResponse({'error': 'Método no permitido'}, status=405)

    db = SessionLocal()
    usuarios = db.query(User).all()
    result = [{'id': user.id, 'username': user.username, 'email': user.email } for user in usuarios]
    db.close()
    return JsonResponse(result, safe=False)


@csrf_exempt
def set_preferences(request, user_id):
    if request.method != 'POST':
        return JsonResponse({'error': 'Método no permitido'}, status=405)

    try:
        data = json.loads(request.body)
    except json.JSONDecodeError:
        return JsonResponse({'error': 'Datos JSON inválidos'}, status=400)

    db = SessionLocal()

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        db.close()
        return JsonResponse({'error': 'Usuario no encontrado'}, status=404)

    # Comprobamos si el usuario ya tiene preferencias guardadas
    existing = db.query(UserPreference).filter(UserPreference.user_id == user_id).first()

    # Campos permitidos a actualizar
    fields = [
        'font_size', 'contrast_mode', 'screen_reader', 
        'animations_enabled', 'navigation_mode', 
        'dislexia', 'espaciado'
    ]

    if existing:
        # Si ya existen preferencias, actualizamos
        for key, value in data.items():
            if key in fields:
                setattr(existing, key, value)
    else:
        # Si no existen preferencias previas, creamos un nuevo registro
        new_preferences = UserPreference(user_id=user_id, **{k: v for k, v in data.items() if k in fields})
        db.add(new_preferences)

    db.commit()
    db.close()

    return JsonResponse({'message': 'Preferencias guardadas'})


def get_preferences(request, user_id):
    if request.method != 'GET':
        return JsonResponse({'error': 'Método no permitido'}, status=405)

    db = SessionLocal()
    pref = db.query(UserPreference).filter(UserPreference.user_id == user_id).first()

    if not pref:
        db.close()
        return JsonResponse({'error': 'Preferencias no encontradas'}, status=404)

    # Devolvemos todos los campos del modelo
    result = {
        'font_size': pref.font_size,
        'contrast_mode': pref.contrast_mode,
        'screen_reader': pref.screen_reader,
        'animations_enabled': pref.animations_enabled,
        'navigation_mode': pref.navigation_mode,
        'dislexia': pref.dislexia,
        'espaciado': pref.espaciado
    }

    db.close()
    return JsonResponse(result)

@csrf_exempt
def create_disability_type(request):
    if request.method != 'POST':
        return JsonResponse({'error': 'Método no permitido'}, status=405)

    data = json.loads(request.body)
    db = SessionLocal()

    existing_type = db.query(DisabilityType).filter(DisabilityType.type_name == data.get('type_name')).first()
    if existing_type:
        db.close()
        return JsonResponse({'error': 'El tipo ya existe'}, status=400)

    new_type = DisabilityType(
        type_name=data.get('type_name'),
        description=data.get('description')
    )
    db.add(new_type)
    db.commit()
    db.refresh(new_type)
    db.close()

    return JsonResponse({'message': 'Tipo de discapacidad creado', 'type_id': new_type.id}, status=201)


def get_disability_types(request):
    db = SessionLocal()
    types = db.query(DisabilityType).all()
    db.close()

    return JsonResponse([{'id': t.id, 'type_name': t.type_name} for t in types], safe=False)

@csrf_exempt
def create_conversation(request):
    if request.method != 'POST':
        return JsonResponse({'error': 'Método no permitido'}, status=405)

    db = SessionLocal()
    try:
        data = json.loads(request.body)
        user_id = data.get("user_id")
        user_message = data.get("user_message", "").strip()
        bot_response = data.get("bot_response", "").strip()

        user = db.query(User).filter(User.id == user_id).first()
        if not user:
            return JsonResponse({'error': 'Usuario no encontrado'}, status=400)

        # Crear la conversación
        conversation = Conversation(
            user_id=user.id,
            conversation_title=""
        )
        db.add(conversation)
        db.commit()
        db.refresh(conversation)

        # Verificar si hay mensaje del usuario
        if user_message:
            first_user_message = Message(
                conversation_id=conversation.id,
                sender="user",
                content=user_message
            )
            db.add(first_user_message)

            # Asignar el título de la conversación
            conversation.conversation_title = user_message[:30]
            db.commit()

        # Verificar si hay respuesta del bot
        if bot_response:
            first_bot_message = Message(
                conversation_id=conversation.id,
                sender="bot",
                content=bot_response
            )
            db.add(first_bot_message)

        # Confirmar ambos mensajes en un solo commit
        db.commit()

        return JsonResponse({
            'conversation_id': conversation.id,
            'conversation_title': conversation.conversation_title,
            'created_at': conversation.created_at.isoformat()
        }, status=201)

    except Exception as e:
        db.rollback()  # Hacer rollback en caso de error
        print(f"Error en create_conversation: {e}")
        return JsonResponse({'error': str(e)}, status=500)

    finally:
        db.close()



@csrf_exempt
def get_conversations_by_user(request, user_id):
    if request.method != 'GET':
        return JsonResponse({'error': 'Método no permitido'}, status=405)

    try:
        db = SessionLocal()
        conversations = db.query(Conversation).filter(Conversation.user_id == user_id).order_by(Conversation.created_at.desc()).all()

        if not conversations:
            return JsonResponse({'message': 'No hay conversaciones registradas para este usuario.'}, status=404)

        result = []

        for conversation in conversations:
            # Obtén el primer mensaje del usuario y la primera respuesta del bot (si existen)
            user_message = db.query(Message).filter(
                Message.conversation_id == conversation.id, 
                Message.sender == "user"
            ).order_by(Message.timestamp).first()

            bot_message = db.query(Message).filter(
                Message.conversation_id == conversation.id, 
                Message.sender == "bot"
            ).order_by(Message.timestamp).first()

            result.append({
                'id': conversation.id,
                'user_id': conversation.user_id,
                'user_message': user_message.content if user_message else "Sin mensaje",
                'bot_response': bot_message.content if bot_message else "Sin respuesta",
                'conversation_title': conversation.conversation_title or (user_message.content[:30] if user_message else "Sin título"),
                'created_at': conversation.created_at.isoformat()
            })

        return JsonResponse(result, safe=False)

    except Exception as e:
        return JsonResponse({'error': f'Error al obtener conversaciones: {str(e)}'}, status=500)

    finally:
        db.close()


@csrf_exempt
def get_conversation_by_id(request, conversation_id):
    if request.method != 'GET':
        return JsonResponse({'error': 'Método no permitido'}, status=405)

    db = SessionLocal()
    try:
        conversation = db.query(Conversation).filter(Conversation.id == conversation_id).first()

        if not conversation:
            return JsonResponse({'error': 'Conversación no encontrada'}, status=404)

        messages = db.query(Message).filter(Message.conversation_id == conversation.id).order_by(Message.timestamp).all()

        response_data = {
            'conversation_id': conversation.id,
            'conversation_title': conversation.conversation_title,
            'created_at': conversation.created_at.isoformat(),
            'messages': [
                {
                    'id': msg.id,
                    'sender': msg.sender,
                    'content': msg.content,
                    'timestamp': msg.timestamp.isoformat()
                }
                for msg in messages
            ]
        }

        return JsonResponse(response_data, status=200)

    except Exception as e:
        return JsonResponse({'error': str(e)}, status=500)
    finally:
        db.close()

@csrf_exempt   
def actualizar_conversacion(request, id):
    db = SessionLocal()

    if request.method == 'PUT':
        try:
            data = json.loads(request.body)
            print(f"Datos recibidos para actualizar conversación {id}: {data}")

            conversation = db.query(Conversation).filter(Conversation.id == id).first()

            if not conversation:
                return JsonResponse({'error': 'Conversación no encontrada'}, status=404)

            # Obtener los mensajes existentes en la conversación
            existing_messages = db.query(Message).filter(Message.conversation_id == id).all()
            has_user_message = any(m.sender == "user" for m in existing_messages)
            has_bot_message = any(m.sender == "bot" for m in existing_messages)

            messages = data.get('messages')
            if not isinstance(messages, list):
                return JsonResponse({'error': 'Formato incorrecto de los mensajes. Se esperaba una lista.'}, status=400)

            for message in messages:
                sender = message.get('sender')
                content = message.get('content')

                # Verificación del tipo de contenido
                if not isinstance(content, str):
                    print(f"El campo 'content' debe ser un string, pero se recibió: {type(content)}")
                    continue

                # Verificar si es el primer mensaje del usuario o del bot
                if sender == "user" and not has_user_message and conversation.conversation_title == "":
                    has_user_message = True
                    conversation.conversation_title = content[:30]
                    db.commit()
                if sender == "bot" and not has_bot_message:
                    has_bot_message = True

                # Guardar el mensaje
                new_message = Message(
                    conversation_id=conversation.id,
                    sender=sender,
                    content=content
                )
                db.add(new_message)

            db.commit()

            print(f"Conversación {id} actualizada con éxito.")
            return JsonResponse({'message': 'Conversación actualizada con éxito'}, status=200)

        except Exception as e:
            print(f"Error al actualizar conversación {id}: {e}")
            return JsonResponse({'error': str(e)}, status=500)

        finally:
            db.close()


@csrf_exempt
def update_title(request, id):
    db = SessionLocal()

    if request.method == 'PUT':
        try:
            data = json.loads(request.body)
            new_title = data.get("conversation_title", "").strip()

            if not new_title:
                return JsonResponse({"error": "El título no puede estar vacío."}, status=400)

            # Limitar a 30 caracteres
            new_title = new_title[:30]

            # Buscar la conversación
            conversation = db.query(Conversation).filter(Conversation.id == id).first()

            if not conversation:
                return JsonResponse({"error": "Conversación no encontrada."}, status=404)

            # Actualizar el título
            conversation.conversation_title = new_title 
            db.commit()

            return JsonResponse({"message": "Título actualizado con éxito."}, status=200)

        except Exception as e:
            print(f"Error al actualizar el título: {e}")
            return JsonResponse({"error": str(e)}, status=500)

        finally:
            db.close()

    return JsonResponse({"error": "Método no permitido."}, status=405)

@csrf_exempt
def save_exercise(request):
    db = SessionLocal()
    if request.method != 'POST':
        return JsonResponse({"error": 'Metodo no permitido'}, status=405)

    try:
        data = json.loads(request.body)
        print("Datos recibidos:", data)
    except json.JSONDecodeError:
        return JsonResponse({'error': "Datos JSON invalidos"}, status=400)

    user_id = data.get('user_id')
    recommend_text = data.get('response')

    if not user_id or not recommend_text:
        return JsonResponse({'error': "Faltan datos para guardar"}, status=400)

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        db.close()
        return JsonResponse({'error': 'Usuario no encontrado'}, status=400)

    # Inicialización de valores por defecto
    titulo = "Título no definido"
    exercise_type = "Desconocido"
    difficulty_level = "Desconocido"

    # Búsqueda del título
    i_titulo = recommend_text.find("**Título:**")
    i_ejercicios = recommend_text.find("**Ejercicios:**")

    if i_titulo != -1 and i_ejercicios != -1:
        titulo_completo = recommend_text[i_titulo + 11:i_ejercicios].strip()
        titulo = ' '.join(titulo_completo.split()[:4])

    # Búsqueda del tipo de ejercicio
    i_tipo = recommend_text.find("**Tipo de ejercicio:**")
    i_dificultad = recommend_text.find("**Nivel de dificultad:**")

    if i_tipo != -1 and i_dificultad != -1:
        exercise_type = recommend_text[i_tipo + 20:i_dificultad].strip()

    # Búsqueda del nivel de dificultad
    if i_dificultad != -1:
        difficulty_level = recommend_text[i_dificultad + 21:].strip()

    print(f"Título procesado: {titulo}")
    print(f"Tipo de ejercicio procesado: {exercise_type}")
    print(f"Nivel de dificultad procesado: {difficulty_level}")

    # Crear nuevo ejercicio
    new_exercise = Exercise(
        user_id=user_id,
        title=titulo,
        description=recommend_text,
        exercise_type=exercise_type,
        completed=False,
        difficulty_level=difficulty_level
    )

    db.add(new_exercise)
    db.commit()
    db.refresh(new_exercise)
    db.close()

    return JsonResponse({
        'message': 'Ejercicio guardado exitosamente',
        'exercise_id': new_exercise.id
    }, status=201)


@csrf_exempt
def download_pdf (request, exercise_id):
    db = SessionLocal()
    exercise = db.query(Exercise).filter(Exercise.id == exercise_id).first()

    # HTML content for the PDF
    html_content = f'''
    <html>
    <head>
        <meta charset="UTF-8">
        <style>
            body {{
                font-family: Arial, sans-serif;
            }}
            .container {{
                padding: 20px;
                margin: auto;
                width: 80%;
                background-color: #f9f9f9;
                border-radius: 10px;
            }}
            .title {{
                font-size: 24px;
                font-weight: bold;
                margin-bottom: 10px;
            }}
            .section {{
                margin-bottom: 15px;
            }}
        </style>
    </head>
    <body>
        <div class='container'>
            <div class='title'>{exercise.title}</div>
            <div class='section'><strong>Ejercicios:</strong></div>
            <div class='section'><strong>Tipo de ejercicio:</strong> {exercise.exercise_type}</div>
            <div class='section'><strong>Nivel de dificultad:</strong> {exercise.difficulty_level}</div>
            <div class='section'>{exercise.description}</div>
        </div>
    </body>
    </html>
    '''
    pdf_path = os.path.join(os.getcwd(), 'temp.pdf')
    options = {
        'encoding': "UTF-8"
    }

    pdfkit.from_string(html_content, pdf_path, options=options)

    with open(pdf_path, 'rb') as pdf:
        response = HttpResponse(pdf.read(), content_type='application/pdf')
        response['Content-Disposition'] = f'attachment; filename="{exercise.title}.pdf"'

    os.remove(pdf_path)

    return response


UPLOAD_DIR = "uploads/"
os.makedirs(UPLOAD_DIR, exist_ok=True)

@csrf_exempt
def save_file_summary(request):
    db = SessionLocal()
    if request.method != 'POST':
        return JsonResponse({"error": 'Método no permitido'}, status=405)

    try:
        file = request.FILES.get("file")
        summary = request.POST.get("summary")
        user_id = request.POST.get("user_id")

        if not file or not user_id:
            return JsonResponse({"error": "Faltan datos para guardar el archivo."}, status=400)

        user = db.query(User).filter(User.id == user_id).first()
        if not user:
            return JsonResponse({'error': 'Usuario no encontrado'}, status=400)

        file_path = os.path.join(UPLOAD_DIR, file.name)
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)

        new_file = File(
            user_id=user.id,
            file_type=file.content_type,
            file_name=file.name,
            file_path=file_path,
            content_summary=summary or "",
            created_at=datetime.utcnow()
        )
        db.add(new_file)
        db.commit()
        db.refresh(new_file)

        db.close()
        return JsonResponse({"message": "Archivo y resumen guardados correctamente.", "file_id": new_file.id}, status=201)

    except Exception as e:
        db.rollback()
        return JsonResponse({"error": f"Error al guardar el archivo: {str(e)}"}, status=500)


def get_monday(date):
    return date - timedelta(days=date.weekday())

@csrf_exempt
def save_weekly_activity(request):
    if request.method != 'POST':
        return JsonResponse({'error': 'Método no permitido'}, status=405)

    data = json.loads(request.body)
    user_id = data.get('user_id')
    activity = data.get('activity')

    if not user_id or not activity:
        return JsonResponse({'error': 'Datos incompletos'}, status=400)

    db = SessionLocal()
    try:
        today = datetime.utcnow()
        week_start = get_monday(today).date()

        record = db.query(UserWeeklyActivity).filter_by(user_id=user_id, week_start=week_start).first()

        if not record:
            record = UserWeeklyActivity(user_id=user_id, week_start=week_start)
            db.add(record)
        
        dias = {
            'Lunes': 'monday',
            'Martes': 'tuesday',
            'Miércoles': 'wednesday',
            'Jueves': 'thursday',
            'Viernes': 'friday',
            'Sábado': 'saturday',
            'Domingo': 'sunday'
        }

        for dia_es, attr in dias.items():
            minutos = activity.get(dia_es, 0)
            if minutos > 0:
                current = getattr(record, attr, 0)
                setattr(record, attr, (current or 0.0) + minutos)

        db.commit()
        return JsonResponse({'message': 'Actividad guardada correctamente'})
    finally:
        db.close()


@csrf_exempt
def get_weekly_activity(request):
    if request.method != 'POST':
        return JsonResponse({'error': 'Método no permitido'}, status=405)

    data = json.loads(request.body)
    user_id = data.get('user_id')

    if not user_id:
        return JsonResponse({'error': 'Falta user_id'}, status=400)

    db = SessionLocal()
    try:
        today = datetime.utcnow()
        week_start = get_monday(today).date()

        record = db.query(UserWeeklyActivity).filter_by(user_id=user_id, week_start=week_start).first()

        if not record:
            return JsonResponse({
                'activity': {
                    'Lunes': 0, 'Martes': 0, 'Miércoles': 0, 'Jueves': 0,
                    'Viernes': 0, 'Sábado': 0, 'Domingo': 0
                }
            })

        return JsonResponse({
            'activity': {
                'Lunes': record.monday,
                'Martes': record.tuesday,
                'Miércoles': record.wednesday,
                'Jueves': record.thursday,
                'Viernes': record.friday,
                'Sábado': record.saturday,
                'Domingo': record.sunday
            }
        })
    finally:
        db.close()

@csrf_exempt
def start_session(request):
    """Inicia una sesión de usuario."""
    if request.method == "POST":
        try:
            data = json.loads(request.body)
            user_id = data.get("user_id")

            if not user_id:
                return JsonResponse({"error": "user_id es requerido"}, status=400)

            db_session = SessionLocal()
            new_session = UserSession(
                user_id=user_id,
                session_token="unique_token",
                start_time=datetime.now()
            )

            db_session.add(new_session)
            db_session.commit()

            return JsonResponse({"session_id": new_session.id})

        except Exception as e:
            logger.exception("Error en start_session")
            return JsonResponse({"error": str(e)}, status=500)

    return JsonResponse({"error": "Método no permitido"}, status=405)

@csrf_exempt
def end_session(request, session_id):
    """Finaliza una sesión existente."""
    if request.method == "POST":
        try:
            db_session = SessionLocal()
            user_session = db_session.query(UserSession).get(session_id)

            if not user_session or user_session.end_time:
                return JsonResponse({"error": "Sesión no encontrada o ya finalizada"}, status=404)

            user_session.end_time = datetime.now()
            db_session.commit()

            return JsonResponse({"message": "Sesión finalizada"})

        except Exception as e:
            return JsonResponse({"error": str(e)}, status=500)

    return JsonResponse({"error": "Método no permitido"}, status=405)