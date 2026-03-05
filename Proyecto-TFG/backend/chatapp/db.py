from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from .models import Base, DisabilityType, User, Session, File, Conversation, Exercise, UserPreference, UserWeeklyActivity, UserSession, Message
import os

DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://admin:admin123@db:5432/midb")

engine = create_engine(DATABASE_URL)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

