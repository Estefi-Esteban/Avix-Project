# Usa una imagen base con Python
FROM python:3.10-slim

WORKDIR /app

# Copiamos el proyecto
COPY . .

# Actualizamos pip e instalamos dependencias
RUN pip install --upgrade pip
RUN pip install -r requirements.txt

# Instalamos dependencias del sistema
RUN apt-get update && apt-get install -y \
    netcat-openbsd \
    curl \
    fontconfig \
    libfreetype6 \
    libjpeg62-turbo \
    libx11-6 \
    libxcb1 \
    libxext6 \
    libxrender1 \
    xfonts-base \
    xfonts-75dpi && \
    rm -rf /var/lib/apt/lists/*

# Instalamos wkhtmltopdf manualmente
#RUN curl -L -o wkhtmltopdf.deb https://github.com/wkhtmltopdf/packaging/releases/download/0.12.6-1/wkhtmltox_0.12.6-1.bullseye_amd64.deb \
    #&& apt-get update \
    #&& apt-get install -y ./wkhtmltopdf.deb \
   # && rm wkhtmltopdf.deb

# Instalamos channels y channels-redis
RUN pip install channels channels-redis

# Exponemos los puertos necesarios
EXPOSE 8000 8001

# Damos permisos de ejecución a los scripts
RUN chmod +x start_servers.sh wait_for_db.sh

# Usamos un script para ejecutar tanto Django como FastAPI
CMD ["./start_servers.sh"]
