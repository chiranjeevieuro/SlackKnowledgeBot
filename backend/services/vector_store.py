"""
Custom SQLite-backed Vector Store using Numpy for Cosine Similarity.
Replaces ChromaDB to avoid C++ build requirements on Windows.
"""
import json
import logging
import sqlite3
import numpy as np
from config import settings

logger = logging.getLogger(__name__)

def get_collection():
    """Dummy warm up function to replace ChromaDB's get_collection"""
    logger.info("Custom SQLite Vector Store ready.")
    return True

def cosine_similarity(vec1: list[float], vec2: list[float]) -> float:
    a = np.array(vec1)
    b = np.array(vec2)
    return float(np.dot(a, b) / (np.linalg.norm(a) * np.linalg.norm(b) + 1e-10))

def store_chunks(
    doc_id: str,
    chunks: list[dict],
    embeddings: list[list[float]],
    scope: str = "org",
    team: str = "general",
    uploader_id: str = "admin",
):
    """Store chunk embeddings in SQLite."""
    conn = sqlite3.connect(settings.SQLITE_DB_PATH)
    cursor = conn.cursor()
    
    for i, chunk in enumerate(chunks):
        chunk_id = f"{doc_id}__chunk_{chunk['chunk_index']}"
        cursor.execute(
            """
            INSERT OR REPLACE INTO chunks 
            (id, doc_id, doc_name, chunk_index, page, scope, team, uploader_id, text, embedding)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                chunk_id,
                doc_id,
                chunk["source"],
                chunk["chunk_index"],
                chunk["page"],
                scope,
                team,
                uploader_id,
                chunk["text"],
                json.dumps(embeddings[i])
            )
        )
    conn.commit()
    conn.close()
    logger.info(f"Stored {len(chunks)} chunks for doc {doc_id} in custom SQLite store.")

def search_chunks(
    query_embedding: list[float],
    n_results: int = 5,
    scope_filter: dict | None = None,
) -> dict:
    """
    Search for similar chunks using Numpy cosine similarity.
    scope_filter: dict similar to ChromaDB where clause, e.g. {"$or": [{"scope": "org"}, ...]}
    """
    conn = sqlite3.connect(settings.SQLITE_DB_PATH)
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()
    
    # We load ALL chunks and filter them in memory, because for a hackathon
    # there are typically < 10,000 chunks, which takes milliseconds.
    cursor.execute("SELECT * FROM chunks")
    rows = cursor.fetchall()
    conn.close()
    
    if not rows:
        return {"ids": [[]], "documents": [[]], "metadatas": [[]], "distances": [[]]}
        
    filtered_rows = []
    
    # Handle access control filter (scope_filter)
    if scope_filter and "$or" in scope_filter:
        or_conditions = scope_filter["$or"]
        for row in rows:
            allowed = False
            row_dict = dict(row)
            for cond in or_conditions:
                if "scope" in cond and not "$and" in cond:
                    if row_dict["scope"] == cond["scope"]:
                        allowed = True
                        break
                elif "$and" in cond:
                    # e.g. [{"scope": "team"}, {"team": user_team}]
                    match_all = True
                    for sub_cond in cond["$and"]:
                        for k, v in sub_cond.items():
                            if row_dict.get(k) != v:
                                match_all = False
                                break
                    if match_all:
                        allowed = True
                        break
            if allowed:
                filtered_rows.append(row_dict)
    else:
        filtered_rows = [dict(r) for r in rows]

    if not filtered_rows:
        return {"ids": [[]], "documents": [[]], "metadatas": [[]], "distances": [[]]}
        
    # Calculate similarities using numpy
    query_arr = np.array(query_embedding)
    
    # Batch embeddings for speed
    chunk_embeddings = np.array([json.loads(r["embedding"]) for r in filtered_rows])
    
    # Cosine similarity: dot product divided by norms
    norms_query = np.linalg.norm(query_arr)
    norms_chunks = np.linalg.norm(chunk_embeddings, axis=1)
    
    # Avoid division by zero
    norms_chunks[norms_chunks == 0] = 1e-10
    
    similarities = np.dot(chunk_embeddings, query_arr) / (norms_query * norms_chunks)
    
    # Get top N indices
    top_n = min(n_results, len(filtered_rows))
    top_indices = np.argsort(similarities)[::-1][:top_n]
    
    # Format to match ChromaDB response
    result = {
        "ids": [[]],
        "documents": [[]],
        "metadatas": [[]],
        "distances": [[]]
    }
    
    for idx in top_indices:
        r = filtered_rows[idx]
        sim = float(similarities[idx])
        # ChromaDB returns "distance", so 1 - similarity
        distance = 1.0 - sim
        
        result["ids"][0].append(r["id"])
        result["documents"][0].append(r["text"])
        result["metadatas"][0].append({
            "doc_id": r["doc_id"],
            "doc_name": r["doc_name"],
            "chunk_index": r["chunk_index"],
            "page": r["page"],
            "scope": r["scope"],
            "team": r["team"],
            "uploader_id": r["uploader_id"],
        })
        result["distances"][0].append(distance)
        
    return result

def delete_doc_chunks(doc_id: str):
    """Delete all chunks for a document."""
    conn = sqlite3.connect(settings.SQLITE_DB_PATH)
    cursor = conn.cursor()
    cursor.execute("DELETE FROM chunks WHERE doc_id = ?", (doc_id,))
    conn.commit()
    conn.close()
    logger.info(f"Deleted chunks for doc {doc_id}")

def get_stats() -> dict:
    """Return collection statistics."""
    conn = sqlite3.connect(settings.SQLITE_DB_PATH)
    cursor = conn.cursor()
    cursor.execute("SELECT COUNT(*) FROM chunks")
    count = cursor.fetchone()[0]
    conn.close()
    return {"total_chunks": count}
