import logging
import google.generativeai as genai
import httpx
from fastapi import APIRouter, HTTPException, UploadFile, File, Depends
from pydantic import BaseModel
import PyPDF2
import tempfile
import time
import logging
from typing import Optional, Dict, List, Any
import re
import traceback
import uvicorn
import uuid
import os
from dotenv import load_dotenv

load_dotenv()
# Configurar el nivel de log para que los mensajes INFO se muestren
logging.basicConfig(level=logging.INFO)

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")

genai.configure(api_key=GEMINI_API_KEY)
router = APIRouter()

class GenerateRequest(BaseModel):
    query: str
    metadata: Optional[Dict[str, int]] = {}

class GenerateRequestRutine(BaseModel):
    query: str
    metadata: Optional[Dict[str, Any]] = {}

class RecommendExerciseRequest(BaseModel):
    user_id: str
    disability_type: str

class GenerateResponse(BaseModel):
    response: str
    next_step: Optional[int] = None



@router.get("/daily_tip", response_model=GenerateResponse)
async def get_daily_tip():
    try:
        prompt_consejo = (
            "Eres un asistente motivacional diseñado para personas con discapacidad. "
            "Da un consejo del día breve, positivo y útil. "
            "Puede ser sobre hábitos saludables, motivación emocional o tips prácticos para la vida diaria. "
            "Usa lenguaje claro, empático y motivador."
        )

        model = genai.GenerativeModel("gemini-2.5-flash")
        response = model.generate_content(prompt_consejo)

        if response and hasattr(response, "text") and response.text:
            return {"response": response.text.strip()}
        else:
            raise ValueError("La respuesta del modelo no contiene texto.")
    except Exception as e:
        logging.error(f"Error en /daily_tip: {str(e)}")
        raise HTTPException(status_code=500, detail="Error al obtener el consejo del día.")
    
    
@router.get("/daily_news", response_model=List[dict])
async def get_daily_news():
    try:
        
        search_query = "noticias accesibilidad inclusión discapacidad tecnología salud igualdad"

        data = await fetch_search_results(search_query)
        news_items = []

        if "results" in data:
            for item in data["results"]:
                news_items.append({
                    "title": item.get("title", "Sin titulo"),
                    "url": item.get("href", "#")
                })

        return news_items
    except Exception as e:
        logging.error(f"Error en /daily_news: {str(e)}")
        raise HTTPException(status_code=500, detail="Error al obtener las noticias del día.")


@router.post("/generate_response_gemini", response_model=GenerateResponse)
async def generate_response_gemini(request: GenerateRequest):
    try:
        user_query = request.query.lower().strip()

        # Definir el prompt general para personas con discapacidad
        prompt_general = (
            "Eres un asistente virtual diseñado para ayudar a personas con discapacidad. "
            "Tu tarea es proporcionar respuestas claras, estructuradas y útiles. "
            "Usa un lenguaje claro, empático y motivador. "
            "Proporciona consejos sobre bienestar, accesibilidad, salud mental, actividades cotidianas o cualquier tema que el usuario necesite. "
            "No inventes información adicional, solo responde de manera precisa, usando un lenguaje accesible y adecuado."
            f"Consulta del usuario: {user_query}"
        )

        messages = [
            {
                "role": "user",
                "parts": [
                    {
                        "text": prompt_general
                    }
                ]
            }
        ]

        model = genai.GenerativeModel("gemini-2.5-flash")
        response = model.generate_content(
            messages,
            generation_config=genai.types.GenerationConfig(temperature=0.2)
        )

        print(f"Raw Response: {response}")

        if response and hasattr(response, "text") and response.text:
            return {"response": response.text.strip()}
        else:
            raise ValueError("La respuesta del modelo no contiene texto.")
            
    except Exception as e:
        logging.error(f"Error en /generate_response_gemini: {str(e)}")
        raise HTTPException(status_code=500, detail="Error al generar respuesta con Gemini.")

async def fetch_search_results(query):
    """Llama a DuckDuckGo a través de main.py para obtener información relevante."""
    async with httpx.AsyncClient() as client:
        try:
            response = await client.post("http://127.0.0.1:8002/search/news", json={"query": query})
            response.raise_for_status()
            return response.json()
        except httpx.RequestError as e:
            logging.error(f"Error al comunicarse con DuckDuckGo: {str(e)}")
            return {"results": []} 


@router.post("/generate_response_context_internet", response_model=GenerateResponse)  
async def generate_response_context_internet(request: GenerateRequest):
    try:
        # Llamar al servicio de DuckDuckGo para obtener resultados de búsqueda
        search_results = await fetch_search_results(request.query)
        results_list = search_results.get("results", [])

        context_summary = "**Información relevante encontrada:**\n\n"
        for item in results_list:
            context_summary += (
                f"**Título:** {item.get('title', 'Sin título')}\n"
                f"**Enlace:** {item.get('href', 'Sin enlace')}\n"
                f"**Descripción:** {item.get('body', 'Sin descripción')}\n\n"
            )

        if not results_list:
            context_summary += "No se encontraron resultados en la búsqueda.\n"

        # Prompt que se envía al modelo Gemini
        user_prompt = (
            "Eres un asistente virtual enfocado en personas con discapacidad. "
            "Tu tarea es responder consultas sobre cualquier tema, brindando información útil, clara y accesible, con énfasis en la accesibilidad o inclusión solo si es relevante. "
            "Usa exclusivamente el siguiente contexto para responder. Si no hay información suficiente, responde lo que puedas e indícalo. "
            "No repitas frases genéricas de bienvenida. Concéntrate en responder directamente a la consulta del usuario. "
            f"\n\nContexto (extraído de Internet):\n{context_summary}\n"
            f"\nConsulta del usuario:\n{request.query}"
        )

        messages = [
            {
                "role": "user",
                "parts": [
                    {
                        "text": user_prompt
                    }
                ]
            }
        ]

        model = genai.GenerativeModel("gemini-2.5-flash")
        response = model.generate_content(
            messages,
            generation_config=genai.types.GenerationConfig(temperature=0.3)
        )

        logging.info(f"Respuesta del modelo: {response}")

        if response and hasattr(response, "text") and response.text:
            return {"response": response.text.strip()}
        else:
            raise ValueError("La respuesta del modelo Gemini-1.5-Pro no contiene texto válido.")

    except Exception as e:
        logging.error(f"Error en la API de Gemini-1.5-Pro: {str(e)}")
        raise HTTPException(status_code=500, detail="Error al generar respuesta con el modelo Gemini-1.5-Pro.")


#Extrae el texto de un archivo PDF utilizando PyPDF2.
async def extract_text_from_pdf(file):
    try:
        reader = PyPDF2.PdfReader(file)
        text = ""
        
        for page in reader.pages:
            text += page.extract_text()
        
        return text.strip() 
    except Exception as e:
        logging.error(f"Error al extraer texto del PDF: {str(e)}")
        raise HTTPException(status_code=500, detail="Error al extraer texto del PDF.")


#Genera una respuesta utilizando el contenido extraído de un archivo PDF
@router.post("/generate_response_from_pdf", response_model=GenerateResponse)
async def generate_response_from_pdf(files: UploadFile = File(...)):
    try:
        pdf_text = await extract_text_from_pdf(files.file)

        if not pdf_text or len(pdf_text.strip()) == 0:
            raise ValueError("No se pudo extraer texto del archivo PDF o está vacío.")

        context_summary = f"**Contenido del PDF extraído:**\n\n{pdf_text}"

        user_prompt = (
            "Eres un asistente virtual profesional especializado en la lectura y comprensión de documentos PDF. "
            "Tu tarea es ayudar a las personas a obtener información precisa y relevante a partir de los contenidos extraídos de PDFs. "
            "Debes proporcionar respuestas claras, estructuradas y útiles utilizando solo la información extraída del documento. "
            "El contexto proviene de un archivo PDF y debe ser utilizado de manera precisa para ofrecer respuestas correctas. "
            "Es importante que no inventes información adicional; debes basarte exclusivamente en los datos contenidos en el PDF. "
            "Si el documento contiene información técnica o compleja, intenta simplificarla para que sea comprensible para cualquier persona. "
            "Si el PDF está incompleto o presenta información difícil de interpretar, ofrece una explicación detallada de lo que se puede deducir. "
            f"Contexto (proporcionado por el archivo PDF): {context_summary}\n\n"
            "Por favor, responde a las preguntas basadas en el contenido del PDF."
        )

        messages = [
            {
                "role": "user",
                "parts": [
                    {
                        "text": user_prompt
                    }
                ]
            }
        ]

        model = genai.GenerativeModel("gemini-2.5-flash")
        response = model.generate_content(messages, generation_config=genai.types.GenerationConfig(temperature=0.7))

        print(f"Raw Response: {response}")

        if response and hasattr(response, "text") and response.text:
            return {"response": response.text.strip()}
        else:
            raise ValueError("La respuesta del modelo Gemini-1.5-Pro no contiene texto válido.")

    except Exception as e:
        logging.error(f"Error en el procesamiento del PDF o la API de Gemini-1.5-Pro: {str(e)}")
        raise HTTPException(status_code=500, detail="Error al generar respuesta con el modelo Gemini-1.5-Pro.")


# Se simplifica el texto introducido por usuario
@router.post("/simplify_text", response_model=GenerateResponse)
async def simplify_text(request: GenerateRequest):
    try:
        prompt = (
            "Eres un experto en comunicación inclusiva, con formación en accesibilidad cognitiva y diseño universal del lenguaje. "
            "Tu tarea es adaptar el texto proporcionado para personas con discapacidad cognitiva, dificultades de comprensión lectora o neurodiversidad. "
            "Debes reescribir el contenido utilizando un lenguaje claro, directo y comprensible, evitando tecnicismos, frases complejas y ambigüedad. "
            "Mantén el contenido fiel al mensaje original, pero utilizando estructuras simples, frases cortas y términos cotidianos. "
            "El objetivo es que cualquier persona, independientemente de su capacidad cognitiva, pueda entenderlo fácilmente.\n\n"
            f'Texto a simplificar:\n"""\n{request.query }\n"""'
        )
        
        model = genai.GenerativeModel("gemini-2.5-flash")
        response = model.generate_content(
            [ { "role": "user", "parts": [ { "text": prompt } ] } ],
            generation_config=genai.types.GenerationConfig(temperature=0.4)
        )

        print(f"Raw Response: {response}")

        if response and hasattr(response, "text"):
            return { "response" : response.text.strip() }
        
        raise ValueError("Respuesta vacia del modelo. ")
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error simplificado texto: {str(e)}")
    
@router.post("/recommend_exercise", response_model=GenerateResponse)
async def recommend_exercise(data: RecommendExerciseRequest):
    try:
        user_id = data.user_id
        disability_type = data.disability_type
        unique_seed = str(uuid.uuid4())

            
        prompt = (
            f"Eres un fisioterapeuta profesional con experiencia en rehabilitación inclusiva y adaptaciones funcionales. "
            f"Tu especialidad es diseñar rutinas de ejercicio personalizadas para personas con discapacidad del tipo: '{disability_type}'. "
            "Hoy estás trabajando con una persona que quiere mejorar su bienestar físico y emocional desde casa, sin necesidad de equipos complejos. "
            "Tu tarea es generar una recomendación breve de ejercicios seguros, de baja intensidad, que puedan realizarse fácilmente "
            "teniendo en cuenta las posibles limitaciones funcionales asociadas a la discapacidad mencionada. \n\n"

            "La recomendación debe incluir: \n"
            "1. Un título motivador corto pero animador, distinto, inspirador y que se sienta unico.\n"
            "2. 2 a 3 ejercicios o actividades sugeridas, explicadas paso a paso, que sean creativos y explicativos.\n"
            "3. Consejos adicionales para mantener la motivación o adaptar el entorno.\n\n"
            "4. Clasificacion del ejercicio: \n"
            "   - Tipo de ejercicio: Puede ser 'fisico', 'mental', 'etc'\n"
            "   - Nivel de dificultad: Puede ser 'baja', 'media' o 'alta'\n"
            "Tienes que devolver la informacion de una manera clara y estructurada, por ejemplo:\n"
            "**Título:** [Título motivador] algo diferente en cada recomendacion\n"
            "**Ejercicios:**\n"
            "- [Ejercicio 1: descripción] creativo que no haya sido mencionado anteriormente\n"
            "- [Ejercicio 2: descripción] con un enfoque diferente\n"
            "**Consejos:**\n"
            "- [Consejo 1]\n"
            "**Tipo de ejercicio:** [físico/mental/relajación] siempre puede cambiar\n"
            "**Nivel de dificultad:** [baja/media/alta] adaptativo segun el usuario \n"

            "Usa un tono amigable, claro, empático y evita jerga médica complicada. "
            "Tu objetivo es que la persona se sienta acompañada y capaz, no sobrecargada. "
            "No des por sentado que puede moverse como alguien sin discapacidad: sé inclusivo y cuidadoso con tus sugerencias.\n\n"
            "Por favor, genera esta recomendación como si la estuvieras escribiendo directamente para el usuario final, con sensibilidad y profesionalismo."
            "Genera una respuesta distinta cada vez asegurando que la experiencia sea enriquecedora, util y personalizada."
            "⚠️ No repitas títulos, ejercicios ni consejos similares a respuestas anteriores. Usa ideas nuevas y variadas."
            f"\n\n[Semilla de variación: {unique_seed}]"
        )

        model = genai.GenerativeModel("gemini-2.5-flash")
        response = model.generate_content(
            [{"role": "user", "parts": [{"text": prompt}]}],
            generation_config=genai.types.GenerationConfig(temperature=0.8, top_p=0.8)
        )

        print(f"Raw Response: {response}")

        if response and hasattr(response, "text"):
            recommendation_text = response.text.strip()

            return {"response": recommendation_text, "user_id": user_id}

        raise ValueError("Respuesta vacía del modelo.")

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error generando recomendación de ejercicio: {str(e)}")
    

# Espera hasta que el archivo esté en estado ACTIVE
def wait_until_file_is_active(file, timeout=30, interval=2):
    start = time.time()
    while time.time() - start < timeout:
        refreshed = genai.get_file(file.name)
        if refreshed.state.name == "ACTIVE":
            return refreshed
        time.sleep(interval)
    raise RuntimeError("El archivo no llegó a estado ACTIVE a tiempo.")

# Ruta para describir el audio
@router.post("/describe_audio", response_model=GenerateResponse)
async def describe_audio(file: UploadFile = File(...)):
    try:
        # Guardamos temporalmente el archivo
        with tempfile.NamedTemporaryFile(delete=False, suffix=".wav") as temp_audio:
            temp_audio.write(await file.read())
            temp_audio_path = temp_audio.name

        prompt = (
            "Eres un profesional en transcribir y describir todo lo que escuches. "
            "Este es un archivo de audio. Tienes que hacerlo de forma clara y precisa."
        )

        uploaded_file = genai.upload_file(path=temp_audio_path, mime_type=file.content_type)
        uploaded_file = wait_until_file_is_active(uploaded_file)

        model = genai.GenerativeModel("gemini-2.5-flash")
        response = model.generate_content(
            [
                {
                    "role": "user",
                    "parts": [
                        {"text": prompt},
                        {"file_data": {"file_uri": uploaded_file.uri}}
                    ]
                }
            ],
            generation_config=genai.types.GenerationConfig(temperature=0.6)
        )

        print(f"Raw Response: {response}")

        if hasattr(response, "text") and isinstance(response.text, str) and response.text.strip():
            return {"response": response.text.strip()}
        elif hasattr(response, "candidates") and response.candidates:
            fallback = response.candidates[0].content.parts[0].text.strip()
            return {"response": fallback}
        else:
            return {"response": "No se pudo obtener una transcripción clara del audio."}

    except Exception as e:
        logging.error(f"Error en /describe_audio: {str(e)}")
        raise HTTPException(status_code=500, detail="Error al procesar el audio con Gemini.")

@router.post("/medical_info_explained", response_model=GenerateResponse)
async def medical_info_explained(data: GenerateRequest):
    try:
        prompt = (
            "Eres un experto en salud con gran habilidad para explicar información médica de forma clara, "
            "fácil de entender y sin jerga complicada. Explica el siguiente texto como si se lo dijeras a alguien sin conocimiento médico:\n\n"
            f"{data.query}"
        )

        model = genai.GenerativeModel("gemini-2.5-flash")
        response = model.generate_content(prompt)
        return {"response": response.text.strip()}

    except Exception as e:
        logging.error(f"Error en /medical_info_explained: {str(e)}")
        raise HTTPException(status_code=500, detail="Error al procesar el texto médico.")

@router.post("/daily_routine_assistant", response_model=GenerateResponse)
async def daily_routine_assistant(data: GenerateRequestRutine):
    try:
        questions = [
            "¿Cuál es tu objetivo principal para el día? ¿Quieres enfocarte en productividad, relajación o ambas?",
            "¿Tienes alguna limitación física o cognitiva que deba tener en cuenta al planificar tu rutina?",
            "¿A qué hora sueles despertarte y acostarte? Esto me ayudará a organizar los bloques de tiempo.",
            "¿Quieres incluir momentos para el ejercicio físico? Si es así, ¿tienes alguna preferencia o restricción?",
            "¿Te gustaría incluir actividades de autocuidado, como técnicas de respiración o meditación?",
            "¿Qué tipo de tareas o responsabilidades tienes hoy? ¿Trabajo, estudio, terapia, etc.?",
            "¿Prefieres tener momentos de descanso programados o deseas mantener la rutina más flexible?"
        ]

        step = int(data.metadata.get("step", 0))
        modo = data.metadata.get("modo", "directo").lower() 
        query = data.query.strip()

        if modo == "directo" and step == 0 and query and len(query.split()) >= 4:
            prompt = (
                "Actúa como un asistente personal empático y especializado en diseñar rutinas diarias inclusivas para personas con discapacidad. "
                "Tu objetivo es crear una rutina realista, adaptativa y motivadora, centrada en el bienestar físico, mental y emocional. "
                "Basado en la siguiente solicitud directa del usuario, diseña una rutina completa:\n\n"
                f"{query}\n\n"
                "Ahora, diseña la rutina diaria paso a paso:"
            )

            model = genai.GenerativeModel("gemini-2.5-flash")
            response = model.generate_content(prompt)

            return {
                "response": response.text.strip(),
                "next_step": None
            }

        if step >= len(questions):
            prompt = (
                "Actúa como un asistente personal empático y especializado en diseñar rutinas diarias inclusivas para personas con discapacidad. "
                "Tu objetivo es crear una rutina realista, adaptativa y motivadora, centrada en el bienestar físico, mental y emocional. "
                "Basado en la información proporcionada, organiza la rutina en bloques de tiempo claros, asegurando un equilibrio entre productividad, "
                "autocuidado y descanso. Adapta las actividades para que sean accesibles y alcanzables para el usuario. Usa un tono cercano y motivador.\n\n"
                f"Información recopilada del usuario:\n{query}\n\n"
                "Ahora, diseña la rutina diaria paso a paso:"
            )

            model = genai.GenerativeModel("gemini-2.5-flash")
            response = model.generate_content(prompt)

            return {
                "response": response.text.strip(),
                "next_step": None
            }

        next_question = questions[step]

        return {
            "response": next_question,
            "next_step": step + 1
        }

    except Exception as e:
        logging.error(f"Error en /daily_routine_assistant: {str(e)}")
        raise HTTPException(status_code=500, detail="Error al generar la rutina diaria.")
