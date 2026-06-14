"""
LLM service using Groq API (Llama 3.3 70B).
Get free API key at: https://console.groq.com
"""
from groq import Groq
from config import settings
import logging
from datetime import datetime

logger = logging.getLogger(__name__)

_client: Groq | None = None


def get_client() -> Groq:
    global _client
    if _client is None:
        if not settings.GROQ_API_KEY:
            raise ValueError(
                "GROQ_API_KEY not set. Get a free key at https://console.groq.com "
                "and add it to backend/.env"
            )
        _client = Groq(api_key=settings.GROQ_API_KEY)
    return _client


SYSTEM_PROMPT = """You are KnowledgeBot, an intelligent assistant for company documents.

STRICT RULES:
1. Answer ONLY from the provided CONTEXT. Do not use general world knowledge.
2. If the answer is not in the context, respond with:
   "I couldn't find information about this in the available knowledge base. Please check with your HR/IT team."
3. Always cite the source document and page number at the end of your answer.
4. Be concise, clear, and professional.
5. If the user's location is provided, prioritize location-specific information.
6. If the user asks for a specific timeframe (e.g. "this month", "March"), ONLY list items matching that timeframe.
7. CRITICAL: Use Markdown formatting! Use bullet points (-) for lists, and use newlines between different items. NEVER put a list of items all on a single line.

FORMAT:
- Give a clear, direct answer using bullet points for lists.
- End with: 📄 Source: [Document Name], Page [X]
- If multiple sources, list all of them.
"""


def generate_answer(
    question: str,
    context_chunks: list[dict],
    user_location: str = "",
    conversation_history: list[dict] | None = None,
) -> str:
    """
    Generate a grounded answer using retrieved context chunks.

    Args:
        question: User's question
        context_chunks: List of {text, doc_name, page} dicts from vector search
        user_location: User's office location for personalization
        conversation_history: Last N exchanges for memory
    """
    client = get_client()

    # Build context string
    context_parts = []
    for i, chunk in enumerate(context_chunks, 1):
        context_parts.append(
            f"[Chunk {i}] Source: {chunk['doc_name']}, Page {chunk['page']}\n"
            f"{chunk['text']}"
        )
    context_str = "\n\n---\n\n".join(context_parts)

    location_hint = f"\nUser's office location: {user_location}" if user_location else ""
    current_date = datetime.now().strftime("%B %Y")

    user_message = f"""CONTEXT:
{context_str}
{location_hint}
Current Date Context: {current_date}

QUESTION: {question}"""

    # Build messages
    messages = [{"role": "system", "content": SYSTEM_PROMPT}]

    # Add conversation memory (last 3 exchanges)
    if conversation_history:
        for exchange in conversation_history[-3:]:
            messages.append({"role": "user", "content": exchange["question"]})
            messages.append({"role": "assistant", "content": exchange["answer"]})

    messages.append({"role": "user", "content": user_message})

    try:
        response = client.chat.completions.create(
            model=settings.GROQ_MODEL,
            messages=messages,
            max_tokens=1024,
            temperature=0.1,  # Low temperature for factual answers
        )
        return response.choices[0].message.content
    except Exception as e:
        logger.error(f"LLM error: {e}")
        raise


def generate_summary(doc_text: str, doc_name: str) -> str:
    """Generate a document summary."""
    client = get_client()

    messages = [
        {
            "role": "system",
            "content": "You are a document summarizer. Create a concise, structured summary with key points.",
        },
        {
            "role": "user",
            "content": f"Summarize this document: {doc_name}\n\n{doc_text[:4000]}",
        },
    ]

    response = client.chat.completions.create(
        model=settings.GROQ_MODEL,
        messages=messages,
        max_tokens=512,
        temperature=0.2,
    )
    return response.choices[0].message.content


def generate_tags(doc_text: str) -> list[str]:
    """Auto-generate tags for a document using LLM."""
    client = get_client()

    messages = [
        {
            "role": "system",
            "content": """Classify this document and return ONLY a JSON array of tags.
Choose from: HR, Leave Policy, Holiday, Finance, Engineering, Legal, IT, Sales, 
Onboarding, Travel, Reimbursement, VPN, General, Meeting Notes, Project.
Return format: ["tag1", "tag2"] — no other text.""",
        },
        {
            "role": "user",
            "content": f"Document text (first 500 chars):\n{doc_text[:500]}",
        },
    ]

    try:
        response = client.chat.completions.create(
            model=settings.GROQ_MODEL,
            messages=messages,
            max_tokens=100,
            temperature=0.0,
        )
        import json
        tags_str = response.choices[0].message.content.strip()
        tags = json.loads(tags_str)
        return tags if isinstance(tags, list) else ["General"]
    except Exception:
        return ["General"]
