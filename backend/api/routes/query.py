"""
Query and RAG routes.
"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional

from services.rag_pipeline import ask, clear_memory
from services.llm import generate_summary
from db.database import execute as db_execute, fetch_all, fetch_one

router = APIRouter(prefix="/api/query", tags=["query"])


class AskRequest(BaseModel):
    question: str
    user_id: str = "user_001"
    user_location: str = "Hyderabad"
    user_team: str = "general"


class FeedbackRequest(BaseModel):
    query_id: str
    helpful: bool  # True = thumbs up, False = thumbs down


class SummarizeRequest(BaseModel):
    doc_id: str


@router.post("/ask")
async def ask_question(req: AskRequest):
    """
    Main RAG endpoint: ask a question, get a grounded answer.
    """
    if not req.question.strip():
        raise HTTPException(status_code=400, detail="Question cannot be empty")

    result = await ask(
        question=req.question,
        user_id=req.user_id,
        user_location=req.user_location,
        user_team=req.user_team,
    )
    return result


@router.post("/feedback")
async def submit_feedback(req: FeedbackRequest):
    """Submit thumbs up/down feedback for a query."""
    await db_execute(
        "UPDATE queries SET helpful=? WHERE id=?",
        (1 if req.helpful else 0, req.query_id),
    )
    return {"message": "Feedback recorded"}


@router.post("/clear-memory")
async def clear_conversation_memory(user_id: str):
    """Clear conversation memory for a user."""
    clear_memory(user_id)
    return {"message": f"Memory cleared for user {user_id}"}


@router.get("/history")
async def get_query_history(user_id: Optional[str] = None, limit: int = 20):
    """Get query history, optionally filtered by user."""
    if user_id:
        rows = await fetch_all(
            "SELECT * FROM queries WHERE user_id=? ORDER BY created_at DESC LIMIT ?",
            (user_id, limit),
        )
    else:
        rows = await fetch_all(
            "SELECT * FROM queries ORDER BY created_at DESC LIMIT ?",
            (limit,),
        )
    return rows


@router.get("/analytics")
async def get_analytics():
    """Analytics: top questions, query counts, feedback stats."""
    total_queries = await fetch_one("SELECT COUNT(*) as count FROM queries", ())
    helpful_count = await fetch_one(
        "SELECT COUNT(*) as count FROM queries WHERE helpful=1", ()
    )
    unhelpful_count = await fetch_one(
        "SELECT COUNT(*) as count FROM queries WHERE helpful=0", ()
    )
    recent_queries = await fetch_all(
        "SELECT question, answer, created_at, latency_ms, helpful FROM queries ORDER BY created_at DESC LIMIT 10"
    )
    avg_latency = await fetch_one(
        "SELECT AVG(latency_ms) as avg FROM queries WHERE latency_ms > 0", ()
    )
    doc_count = await fetch_one("SELECT COUNT(*) as count FROM documents WHERE status='ready'", ())
    user_count = await fetch_one("SELECT COUNT(*) as count FROM users", ())

    return {
        "total_queries": total_queries["count"] if total_queries else 0,
        "helpful_count": helpful_count["count"] if helpful_count else 0,
        "unhelpful_count": unhelpful_count["count"] if unhelpful_count else 0,
        "avg_latency_ms": round(avg_latency["avg"] or 0, 1) if avg_latency else 0,
        "doc_count": doc_count["count"] if doc_count else 0,
        "user_count": user_count["count"] if user_count else 0,
        "recent_queries": recent_queries,
    }
