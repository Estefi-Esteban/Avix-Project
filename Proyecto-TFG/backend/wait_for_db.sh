#!/bin/sh

# Espera a que la base de datos esté disponible
echo "Esperando a la base de datos..."

# Intenta conectarse a la base de datos hasta que esté lista
while ! nc -z db 5432; do
  sleep 1
done

echo "Base de datos disponible, arrancando servidor Django..."

# Ejecuta el comando original (levantar Django)
exec "$@"
