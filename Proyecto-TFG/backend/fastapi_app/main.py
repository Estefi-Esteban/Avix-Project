from fastapi import FastAPI, HTTPException
from fastapi_app import prompt_engineering 
from fastapi.middleware.cors import CORSMiddleware
import logging
from ddgs import DDGS
from pydantic import BaseModel


app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:8000"],  # Django frontend
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(prompt_engineering.router, prefix="/llm", tags=["LLM"])

