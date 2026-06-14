"""
FastAPI application entry point for KnowledgeBot.
"""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager

from db.database import init_db
from api.routes import documents, query, users
from services.vector_store import get_collection
from config import settings
import logging

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup and shutdown events."""
    logger.info("🚀 KnowledgeBot starting up...")
    await init_db()
    get_collection()  # Warm up ChromaDB
    logger.info("✅ Database and vector store ready.")
    yield
    logger.info("👋 KnowledgeBot shutting down.")


app = FastAPI(
    title="KnowledgeBot API",
    description="Intelligent Slack Knowledge Base — RAG-powered Q&A over company documents",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.FRONTEND_URL, "http://localhost:3000", "http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register routers
app.include_router(documents.router)
app.include_router(query.router)
app.include_router(users.router)


@app.get("/")
async def root():
    return {
        "app": "KnowledgeBot",
        "version": "1.0.0",
        "status": "running",
        "docs": "/docs",
    }


@app.get("/health")
async def health():
    from services.vector_store import get_stats
    stats = get_stats()
    return {
        "status": "healthy",
        "vector_chunks": stats["total_chunks"],
    }
