"""
Text chunking service.
Uses LangChain's RecursiveCharacterTextSplitter for smart chunking.
"""
from langchain_text_splitters import RecursiveCharacterTextSplitter
from config import settings


def chunk_pages(pages: list[dict]) -> list[dict]:
    """
    Split page texts into overlapping chunks for embedding.

    Args:
        pages: list of {page, text, source} dicts from parser

    Returns:
        list of {chunk_index, page, text, source} dicts
    """
    splitter = RecursiveCharacterTextSplitter(
        chunk_size=settings.CHUNK_SIZE,
        chunk_overlap=settings.CHUNK_OVERLAP,
        separators=["\n\n", "\n", ". ", " ", ""],
    )

    chunks = []
    chunk_index = 0

    for page_data in pages:
        page_text = page_data["text"]
        page_num = page_data["page"]
        source = page_data["source"]

        splits = splitter.split_text(page_text)
        for split in splits:
            if split.strip():
                chunks.append({
                    "chunk_index": chunk_index,
                    "page": page_num,
                    "text": split.strip(),
                    "source": source,
                })
                chunk_index += 1

    return chunks
