from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy import Column, Integer, String, ForeignKey, Text, DateTime, Boolean, Date, Time, Float
from sqlalchemy.orm import relationship
from datetime import datetime, timezone

Base = declarative_base()

# --------------------------------------------------------------------------------------
class DisabilityType(Base):
    __tablename__ = 'disability_types'

    id = Column(Integer, primary_key=True, index=True)
    type_name = Column(String(100), unique=True, nullable=False)  # Ejemplo: visual, auditiva, motora, cognitiva...
    description = Column(Text, nullable=True)

    users = relationship("User", back_populates="disability_type")


# --------------------------------------------------------------------------------------
class User(Base):
    __tablename__ = 'users'

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(255), unique=True, nullable=False)
    email = Column(String(255), unique=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    disability_type_id = Column(Integer, ForeignKey('disability_types.id'), nullable=True)  # Referencia a DisabilityType
    created_at = Column(DateTime, default=datetime.utcnow)

    # role = relationship("Role", back_populates="users")
    disability_type = relationship("DisabilityType", back_populates="users")  # Relación con DisabilityType
    sessions = relationship("Session", back_populates="user", cascade="all, delete")
    conversations = relationship("Conversation", back_populates="user", cascade="all, delete")
    files = relationship("File", back_populates="user", cascade="all, delete")
    exercises = relationship("Exercise", back_populates="user", cascade="all, delete")
    preferences = relationship("UserPreference", back_populates="user", uselist=False, cascade="all, delete")
    user_sessions = relationship("UserSession", back_populates="user", cascade="all, delete")
    weekly_activities = relationship("UserWeeklyActivity", back_populates="user", cascade="all, delete-orphan")


class UserSession(Base):
    __tablename__ = 'user_sessions'

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey('users.id'), nullable=False)
    session_token = Column(String(255), nullable=False)
    start_time = Column(DateTime, default=datetime.now(timezone.utc)) # Hemos quitado datetime.utcnow
    end_time = Column(DateTime, nullable=True)  # Puede ser None mientras la sesión está activa

    # Relación con el modelo User
    user = relationship("User", back_populates="user_sessions")


class UserWeeklyActivity(Base):
    __tablename__ = 'user_weekly_activity'

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey('users.id'), nullable=False)
    
    # Fecha del lunes de esa semana (para identificar la semana)
    week_start = Column(Date, nullable=False)

    # Minutos de actividad acumulados para cada día de la semana
    monday = Column(Float, default=0.0)
    tuesday = Column(Float, default=0.0)
    wednesday = Column(Float, default=0.0)
    thursday = Column(Float, default=0.0)
    friday = Column(Float, default=0.0)
    saturday = Column(Float, default=0.0)
    sunday = Column(Float, default=0.0)

    # Relación con el usuario
    user = relationship("User", back_populates="weekly_activities")

    def add_minutes(self, day_name: str, minutes: float):
        # Actualiza el día correspondiente sumando minutos
        current = getattr(self, day_name.lower(), None)
        if current is not None:
            setattr(self, day_name.lower(), current + minutes)
        else:
            raise ValueError(f"Día inválido: {day_name}")


# --------------------------------------------------------------------------------------
class Session(Base):
    __tablename__ = 'sessions'

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey('users.id'))
    session_token = Column(String(255), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    expires_at = Column(DateTime, nullable=False)

    user = relationship("User", back_populates="sessions")


# --------------------------------------------------------------------------------------
class File(Base):
    __tablename__ = 'files'

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey('users.id'))
    file_type = Column(String(50), nullable=False)  # Ejemplo: pdf, imagen, audio...
    file_name = Column(String(255), nullable=False)
    file_path = Column(String(255), nullable=False)
    content_summary = Column(Text, nullable=True)  # Resúmenes generados con endpoint usando Gemini
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="files")


# --------------------------------------------------------------------------------------
class Conversation(Base):
    __tablename__ = 'conversations'

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey('users.id'))
    conversation_title = Column(String(255), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    def update_title(self, new_title):
        """
        Actualiza el título de la conversación, truncándolo a 30 caracteres.
        """
        self.conversation_title = new_title[:30]

    user = relationship("User", back_populates="conversations")
    messages = relationship("Message", back_populates="conversation", cascade="all, delete-orphan")


class Message(Base):
    __tablename__ = 'messages'

    id = Column(Integer, primary_key=True, index=True)
    conversation_id = Column(Integer, ForeignKey('conversations.id'))
    sender = Column(Text, nullable=False)  # "user" o "bot"
    content = Column(Text, nullable=False)
    timestamp = Column(DateTime, default=datetime.utcnow)

    conversation = relationship("Conversation", back_populates="messages")

# --------------------------------------------------------------------------------------
class Exercise(Base):
    __tablename__ = 'exercises'

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey('users.id'))
    title = Column(Text, nullable=False)
    description = Column(Text, nullable=False)
    exercise_type = Column(String(255), nullable=False)  # Ejemplo: 'mental', 'físico', 'relajación'...
    completed = Column(Boolean, default=False)  # Registro de si el ejercicio ha sido completado
    difficulty_level = Column(String(255), nullable=True)  # 'baja', 'media', 'alta' (nivel de dificultad)
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="exercises")


# --------------------------------------------------------------------------------------
class UserPreference(Base):
    __tablename__ = 'user_preferences'

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey('users.id'), unique=True)
    font_size = Column(String(20), nullable=True)  # 'small', 'medium', 'large'
    contrast_mode = Column(String(20), nullable=True)  # 'normal', 'high', 'dark'
    screen_reader = Column(Boolean, default=False)  # Activar/desactivar lectura automática
    animations_enabled = Column(Boolean, default=True)  # Activar o desactivar animaciones
    navigation_mode = Column(String(20), nullable=True)  # 'normal', 'keyboard', 'voice'
    dislexia = Column(Boolean, default=False)  # Apto dislexia
    espaciado = Column(String(20), nullable=True)  # 'small', 'medium', 'large'
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="preferences")

# --------------------------------------------------------------------------------------