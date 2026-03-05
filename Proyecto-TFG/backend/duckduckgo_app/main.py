from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
import logging
from ddgs import DDGS
from pydantic import BaseModel

# Búsqueda de noticias externa
class SearchRequest(BaseModel):
    query: str

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:8000"],  # Frontend en este puerto
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.post("/search/news")
async def search_news(request: SearchRequest):
    try:
        results_list = []
        try:
            with DDGS() as ddgs:
                results = ddgs.text(
                    keywords=request.query,
                    region="wt-wt",
                    safesearch="moderate",
                    timelimit=None,
                    max_results=5
                )
                results_list = list(results)
        except ValueError:
            logging.warning("Error con backend 'html'. Probando 'lite'.")
            with DDGS() as ddgs:
                results = ddgs.text(
                    keywords=request.query,
                    region="wt-wt",
                    safesearch="moderate",
                    timelimit=None,
                    max_results=5,
                    backend="lite"
                )
                results_list = list(results)

        if not results_list:
            return {"message": "No se encontraron resultados."}

        return {"results": results_list}

    except Exception as e:
        logging.error(f"Error al buscar en DuckDuckGo: {str(e)}")
        raise HTTPException(status_code=500, detail="Error en la búsqueda.")

