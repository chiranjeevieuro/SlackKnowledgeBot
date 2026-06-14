"""
Embedding service using Sentence Transformers (local, no API key needed).
Model: all-MiniLM-L6-v2 — 384 dimensions, fast, good quality.
"""
from sentence_transformers import SentenceTransformer
from config import settings
import logging

logger = logging.getLogger(__name__)

# Singleton — loaded once at startup
_model: SentenceTransformer | None = None


def get_model() -> SentenceTransformer:
    global _model
    if _model is None:
        logger.info(f"Loading embedding model: {settings.EMBEDDING_MODEL}")
        _model = SentenceTransformer(settings.EMBEDDING_MODEL)
        logger.info("Embedding model loaded.")
    return _model


def embed_texts(texts: list[str]) -> list[list[float]]:
    """Embed a list of texts and return as list of float vectors."""
    model = get_model()
    embeddings = model.encode(texts, batch_size=32, show_progress_bar=False)
    return embeddings.tolist()


def embed_query(query: str) -> list[float]:
    """Embed a single query string."""
    model = get_model()
    embedding = model.encode([query], show_progress_bar=False)
    return embedding[0].tolist()
