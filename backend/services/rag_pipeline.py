"""
Full RAG pipeline orchestrator.
Connects: embed query → vector search → LLM generation → structured response.
"""
import time
import uuid
from services.embedder import embed_query
from services.vector_store import search_chunks
from services.llm import generate_answer
from db.database import execute as db_execute
from config import settings
import logging

logger = logging.getLogger(__name__)

# In-memory conversation memory per user session
# {user_id: [{"question": ..., "answer": ...}]}
_conversation_memory: dict[str, list[dict]] = {}


def build_scope_filter(user_id: str, user_team: str, scope_override: str | None = None) -> dict | None:
    """
    Build ChromaDB where filter based on user's access.
    User can see: org-wide docs + their team docs + their own personal docs.
    """
    # ChromaDB $or syntax
    return {
        "$or": [
            {"scope": "org"},
            {"$and": [{"scope": "team"}, {"team": user_team}]},
            {"$and": [{"scope": "personal"}, {"uploader_id": user_id}]},
        ]
    }


async def ask(
    question: str,
    user_id: str = "user_001",
    user_location: str = "Hyderabad",
    user_team: str = "general",
) -> dict:
    """
    Full RAG pipeline: question → embedding → search → LLM → answer.

    Returns:
        {answer, sources, chunks_used, latency_ms, query_id}
    """
    start_time = time.time()
    query_id = str(uuid.uuid4())

    # 1. Embed the question
    logger.info(f"[RAG] Embedding question: {question[:80]}")
    q_embedding = embed_query(question)

    # 2. Build access filter
    scope_filter = build_scope_filter(user_id, user_team)

    # 3. Search ChromaDB
    logger.info("[RAG] Searching vector store...")
    try:
        results = search_chunks(
            query_embedding=q_embedding,
            n_results=settings.TOP_K_RESULTS,
            scope_filter=scope_filter,
        )
    except Exception as e:
        logger.warning(f"Scope filter failed, trying without filter: {e}")
        results = search_chunks(
            query_embedding=q_embedding,
            n_results=settings.TOP_K_RESULTS,
        )

    # 4. Extract chunks
    chunks = []
    if results["documents"] and results["documents"][0]:
        for doc, meta, dist in zip(
            results["documents"][0],
            results["metadatas"][0],
            results["distances"][0],
        ):
            chunks.append({
                "text": doc,
                "doc_name": meta.get("doc_name", "Unknown"),
                "page": meta.get("page", 1),
                "doc_id": meta.get("doc_id", ""),
                "similarity": round(1 - dist, 3),  # cosine similarity
            })

    if not chunks:
        answer = (
            "I couldn't find any relevant documents in the knowledge base. "
            "Please make sure documents have been uploaded, or try rephrasing your question."
        )
        sources = []
    else:
        # 5. Get conversation memory
        history = _conversation_memory.get(user_id, [])

        # 6. Generate answer with LLM
        logger.info(f"[RAG] Generating answer from {len(chunks)} chunks...")
        answer = generate_answer(
            question=question,
            context_chunks=chunks,
            user_location=user_location,
            conversation_history=history,
        )

        # 7. Build sources list (deduplicated)
        seen = set()
        sources = []
        for c in chunks:
            key = f"{c['doc_name']}:{c['page']}"
            if key not in seen:
                seen.add(key)
                sources.append({
                    "doc_name": c["doc_name"],
                    "page": c["page"],
                    "similarity": c["similarity"],
                })

        # 8. Update conversation memory
        memory = _conversation_memory.setdefault(user_id, [])
        memory.append({"question": question, "answer": answer})
        if len(memory) > 10:
            memory.pop(0)

    latency_ms = int((time.time() - start_time) * 1000)

    # 9. Save to query history
    import json
    await db_execute(
        "INSERT INTO queries (id, question, answer, sources, user_id, latency_ms) VALUES (?,?,?,?,?,?)",
        (query_id, question, answer, json.dumps(sources), user_id, latency_ms),
    )

    logger.info(f"[RAG] Done in {latency_ms}ms")

    return {
        "query_id": query_id,
        "question": question,
        "answer": answer,
        "sources": sources,
        "chunks_used": len(chunks),
        "latency_ms": latency_ms,
    }


def clear_memory(user_id: str):
    """Clear conversation memory for a user."""
    _conversation_memory.pop(user_id, None)
