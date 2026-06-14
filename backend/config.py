"""
Configuration and settings for KnowledgeBot backend.
"""
from pydantic_settings import BaseSettings
from pathlib import Path


class Settings(BaseSettings):
    # Groq LLM - get free key at https://console.groq.com
    GROQ_API_KEY: str = ""
    GROQ_MODEL: str = "llama-3.3-70b-versatile"

    # Embedding model (local, no key needed)
    EMBEDDING_MODEL: str = "all-MiniLM-L6-v2"

    # Storage
    CHROMA_PERSIST_DIR: str = "./chroma_db"
    SQLITE_DB_PATH: str = "./kb.sqlite"
    UPLOADS_DIR: str = "./uploads"

    # Chunking
    CHUNK_SIZE: int = 800
    CHUNK_OVERLAP: int = 100
    TOP_K_RESULTS: int = 10

    # Slack (optional - for future real Slack integration)
    SLACK_BOT_TOKEN: str = ""
    SLACK_APP_TOKEN: str = ""
    SLACK_SIGNING_SECRET: str = ""

    # CORS
    FRONTEND_URL: str = "http://localhost:5173"

    class Config:
        env_file = ".env"
        extra = "ignore"


settings = Settings()

# Ensure directories exist
Path(settings.UPLOADS_DIR).mkdir(parents=True, exist_ok=True)
Path(settings.CHROMA_PERSIST_DIR).mkdir(parents=True, exist_ok=True)
