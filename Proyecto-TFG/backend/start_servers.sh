#!/bin/bash

# Esperamos a que la base de datos esté lista
./wait_for_db.sh

# Iniciar Daphne (ASGI server para WebSockets)
echo "Iniciando Daphne..."
daphne -b 0.0.0.0 -p 8003 avix.asgi:application &

# Ejecutar Django en segundo plano
echo "Iniciando Django..."
python manage.py runserver 0.0.0.0:8000 &

# Ejecutar FastAPI
echo "Iniciando FastAPI..."
uvicorn fastapi_app.main:app --host 0.0.0.0 --port 8001 &

echo "Iniciando DuckDuckGo Service..."
uvicorn duckduckgo_app.main:app --host 0.0.0.0 --port 8002 &


wait