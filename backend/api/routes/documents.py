"""
Document upload and management routes.
"""
import uuid
import json
import asyncio
from pathlib import Path
from fastapi import APIRouter, UploadFile, File, Form, HTTPException, BackgroundTasks
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from typing import Optional

from services.document_parser import parse_document
from services.chunker import chunk_pages
from services.embedder import embed_texts
from services.vector_store import store_chunks, delete_doc_chunks
from services.llm import generate_tags
from db.database import execute as db_execute, fetch_all, fetch_one
from config import settings

router = APIRouter(prefix="/api/documents", tags=["documents"])


class UrlIngestRequest(BaseModel):
    url: str
    scope: str = "org"
    team: str = "general"
    uploader_id: str = "user_001"


async def process_document(
    doc_id: str,
    file_bytes: bytes,
    filename: str,
    content_type: str,
    scope: str,
    team: str,
    uploader_id: str,
    url: Optional[str] = None,
):
    """Background task: parse → chunk → embed → store."""
    try:
        # 1. Parse
        pages = parse_document(file_bytes, filename, content_type, url)

        # 2. Chunk
        chunks = chunk_pages(pages)

        if not chunks:
            await db_execute(
                "UPDATE documents SET status='failed', chunk_count=0 WHERE id=?",
                (doc_id,),
            )
            return

        # 3. Embed
        texts = [c["text"] for c in chunks]
        embeddings = embed_texts(texts)

        # 4. Store in vector DB
        store_chunks(doc_id, chunks, embeddings, scope, team, uploader_id)

        # 5. Auto-generate tags
        sample_text = " ".join(texts[:5])
        tags = generate_tags(sample_text)

        # 6. Update DB
        await db_execute(
            "UPDATE documents SET status='ready', chunk_count=?, tags=? WHERE id=?",
            (len(chunks), json.dumps(tags), doc_id),
        )

    except Exception as e:
        await db_execute(
            "UPDATE documents SET status='failed' WHERE id=?",
            (doc_id,),
        )
        raise


@router.post("/upload")
async def upload_document(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    scope: str = Form("org"),
    team: str = Form("general"),
    uploader_id: str = Form("user_001"),
):
    """Upload a PDF, DOCX, or TXT file to the knowledge base."""
    doc_id = str(uuid.uuid4())
    file_bytes = await file.read()
    filename = file.filename or "document"
    content_type = file.content_type or ""

    # Save file to disk
    upload_path = Path(settings.UPLOADS_DIR) / f"{doc_id}_{filename}"
    upload_path.write_bytes(file_bytes)

    # Insert into DB as 'processing'
    await db_execute(
        """INSERT INTO documents (id, name, type, size_bytes, scope, team, uploader_id, status)
           VALUES (?,?,?,?,?,?,?,'processing')""",
        (doc_id, filename, Path(filename).suffix.lstrip("."), len(file_bytes), scope, team, uploader_id),
    )

    # Process in background
    background_tasks.add_task(
        process_document, doc_id, file_bytes, filename, content_type, scope, team, uploader_id
    )

    return {"doc_id": doc_id, "name": filename, "status": "processing"}


@router.post("/url")
async def ingest_url(req: UrlIngestRequest, background_tasks: BackgroundTasks):
    """Ingest content from a URL."""
    doc_id = str(uuid.uuid4())
    filename = req.url.split("/")[-1] or "webpage"
    if not filename.endswith((".html", ".htm", ".pdf")):
        filename = f"webpage_{filename[:30]}"

    await db_execute(
        """INSERT INTO documents (id, name, type, scope, team, uploader_id, status)
           VALUES (?,?,'url',?,?,?,'processing')""",
        (doc_id, req.url, req.scope, req.team, req.uploader_id),
    )

    background_tasks.add_task(
        process_document, doc_id, b"", filename, "text/html", req.scope, req.team, req.uploader_id, req.url
    )

    return {"doc_id": doc_id, "name": req.url, "status": "processing"}


@router.get("")
async def list_documents():
    """List all documents in the knowledge base."""
    docs = await fetch_all(
        "SELECT * FROM documents ORDER BY created_at DESC"
    )
    for doc in docs:
        doc["tags"] = json.loads(doc.get("tags") or "[]")
    return docs


@router.get("/{doc_id}")
async def get_document(doc_id: str):
    """Get a single document by ID."""
    doc = await fetch_one("SELECT * FROM documents WHERE id=?", (doc_id,))
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    doc["tags"] = json.loads(doc.get("tags") or "[]")
    return doc


@router.delete("/{doc_id}")
async def delete_document(doc_id: str):
    """Delete a document and all its chunks."""
    doc = await fetch_one("SELECT id FROM documents WHERE id=?", (doc_id,))
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")

    delete_doc_chunks(doc_id)
    await db_execute("DELETE FROM documents WHERE id=?", (doc_id,))

    return {"message": "Document deleted successfully"}


@router.get("/{doc_id}/status")
async def get_status(doc_id: str):
    """Poll document processing status."""
    doc = await fetch_one(
        "SELECT id, status, chunk_count, tags FROM documents WHERE id=?",
        (doc_id,),
    )
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    doc["tags"] = json.loads(doc.get("tags") or "[]")
    return doc
