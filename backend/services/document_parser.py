"""
Document parsing service.
Supports: PDF, DOCX, plain text, URLs.
"""
import io
import requests
from pathlib import Path
from bs4 import BeautifulSoup
from typing import Optional


def parse_pdf(file_bytes: bytes, filename: str) -> list[dict]:
    """Extract text from PDF, page by page."""
    import fitz  # PyMuPDF

    pages = []
    doc = fitz.open(stream=file_bytes, filetype="pdf")
    for page_num, page in enumerate(doc, start=1):
        text = page.get_text("text").strip()
        if text:
            pages.append({
                "page": page_num,
                "text": text,
                "source": filename,
            })
    doc.close()
    return pages


def parse_docx(file_bytes: bytes, filename: str) -> list[dict]:
    """Extract text from DOCX, paragraph by paragraph grouped into pages."""
    from docx import Document

    doc = Document(io.BytesIO(file_bytes))
    paragraphs = [p.text.strip() for p in doc.paragraphs if p.text.strip()]

    # Group ~20 paragraphs as 1 "page"
    pages = []
    chunk_size = 20
    for i in range(0, len(paragraphs), chunk_size):
        text = "\n".join(paragraphs[i:i + chunk_size])
        pages.append({
            "page": (i // chunk_size) + 1,
            "text": text,
            "source": filename,
        })
    return pages


def parse_url(url: str) -> list[dict]:
    """Scrape text content from a URL."""
    headers = {"User-Agent": "Mozilla/5.0 KnowledgeBot/1.0"}
    resp = requests.get(url, headers=headers, timeout=15)
    resp.raise_for_status()

    soup = BeautifulSoup(resp.text, "lxml")

    # Remove noise
    for tag in soup(["script", "style", "nav", "footer", "header", "aside"]):
        tag.decompose()

    text = soup.get_text(separator="\n", strip=True)
    lines = [l.strip() for l in text.splitlines() if len(l.strip()) > 30]
    text = "\n".join(lines)

    # Split into chunks of ~1000 chars treated as "pages"
    pages = []
    chunk = 1000
    for i in range(0, len(text), chunk):
        pages.append({
            "page": (i // chunk) + 1,
            "text": text[i:i + chunk],
            "source": url,
        })
    return pages


def parse_text(content: str, filename: str) -> list[dict]:
    """Parse plain text content."""
    lines = content.strip().splitlines()
    chunks = []
    chunk_size = 50  # lines per "page"
    for i in range(0, len(lines), chunk_size):
        text = "\n".join(lines[i:i + chunk_size]).strip()
        if text:
            chunks.append({
                "page": (i // chunk_size) + 1,
                "text": text,
                "source": filename,
            })
    return chunks


def parse_document(
    file_bytes: Optional[bytes],
    filename: str,
    content_type: str,
    url: Optional[str] = None,
) -> list[dict]:
    """Route to correct parser based on type."""
    if url:
        return parse_url(url)

    ext = Path(filename).suffix.lower()
    if ext == ".pdf" or "pdf" in content_type:
        return parse_pdf(file_bytes, filename)
    elif ext in (".docx", ".doc") or "word" in content_type:
        return parse_docx(file_bytes, filename)
    elif ext == ".txt" or "text/plain" in content_type:
        return parse_text(file_bytes.decode("utf-8", errors="ignore"), filename)
    else:
        # Try as text fallback
        try:
            return parse_text(file_bytes.decode("utf-8", errors="ignore"), filename)
        except Exception:
            raise ValueError(f"Unsupported file type: {ext}")
