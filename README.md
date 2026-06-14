# 🤖 KnowledgeBot — Intelligent Company Knowledge Base

> RAG-powered company knowledge assistant · Slack-inspired UI · No model training needed

---

## 🚀 Quick Start (5 minutes)

### Step 1: Get Your Free Groq API Key
1. Go to [https://console.groq.com](https://console.groq.com)
2. Sign up (free, no credit card)
3. Create an API key
4. Copy it

### Step 2: Configure Backend
```bash
cd backend
copy .env.example .env
# Open .env and replace "your_groq_api_key_here" with your actual key
```

### Step 3: Install & Run Backend
```bash
cd backend
python -m venv venv
venv\Scripts\activate        # Windows
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```
> ⏳ First run downloads the embedding model (~90MB). Wait for "Application startup complete."

### Step 4: Install & Run Frontend
Open a **new terminal**:
```bash
cd frontend
npm install
npm run dev
```

### Step 5: Open the App
Open your browser: **http://localhost:5173**

---

## 📋 Demo Flow (for hackathon judges)

1. **Upload** `sample_docs/HR_Policy_2025.txt` → scope: Organisation
2. **Upload** `sample_docs/Holiday_Calendar_2025.txt` → scope: Organisation
3. **Wait** for status to show ✅ Ready
4. Go to **KnowledgeBot** chat
5. **Ask**: `What is the maternity leave policy?`
   → Gets cited answer from HR_Policy_2025
6. Set location to **Hyderabad** in Settings
7. **Ask**: `What are the Hyderabad holidays this month?`
   → Gets Hyderabad-specific holidays
8. **Ask**: `What is the WiFi password?`
   → Bot says "I couldn't find this in the knowledge base" (no hallucination!)
9. Show **Analytics** page → query history, feedback stats

---

## 🏗️ Architecture

```
User Question
     │
     ▼
[Sentence Transformers]  ← local, no API key
     │ query embedding
     ▼
[ChromaDB]  ← similarity search
     │ top-5 relevant chunks
     ▼
[Groq Llama 3.3 70B]  ← free API
     │ grounded answer + citation
     ▼
[React UI]  ← Slack-inspired chat
```

## 📁 Project Structure

```
slack-kb/
├── backend/
│   ├── main.py              # FastAPI app
│   ├── config.py            # Settings
│   ├── requirements.txt
│   ├── .env.example         # Copy to .env
│   ├── api/routes/
│   │   ├── documents.py     # Upload/list/delete
│   │   ├── query.py         # Ask/feedback/analytics
│   │   └── users.py         # User profiles
│   ├── services/
│   │   ├── document_parser.py  # PDF/DOCX/URL parsing
│   │   ├── chunker.py          # Text chunking
│   │   ├── embedder.py         # Sentence Transformers
│   │   ├── vector_store.py     # ChromaDB wrapper
│   │   ├── llm.py              # Groq API
│   │   └── rag_pipeline.py     # Full RAG pipeline
│   └── db/database.py       # SQLite
├── frontend/
│   └── src/
│       ├── pages/
│       │   ├── ChatPage.jsx     # Main chat interface
│       │   ├── UploadPage.jsx   # Document upload
│       │   ├── KnowledgePage.jsx # Browse KB
│       │   ├── AnalyticsPage.jsx # Usage stats
│       │   └── SettingsPage.jsx  # User profile
│       └── index.css        # Complete design system
└── sample_docs/
    ├── HR_Policy_2025.txt
    └── Holiday_Calendar_2025.txt
```

## ✨ Features

| Feature | Status |
|---------|--------|
| PDF upload | ✅ |
| DOCX upload | ✅ |
| URL ingestion | ✅ |
| Plain text upload | ✅ |
| RAG pipeline | ✅ |
| Grounded answers (no hallucination) | ✅ |
| Source citations | ✅ |
| Upload scope (org/team/personal) | ✅ |
| Employee location profile | ✅ |
| Conversation memory (last 3) | ✅ |
| Auto document tagging | ✅ |
| Thumbs up/down feedback | ✅ |
| Analytics dashboard | ✅ |
| User switching (demo) | ✅ |
| Slack-inspired UI | ✅ |

## 🔑 Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `GROQ_API_KEY` | ✅ Yes | Free from console.groq.com |
| `SLACK_BOT_TOKEN` | ❌ Optional | For real Slack integration |

## 🛠️ Tech Stack

- **LLM**: Groq API — Llama 3.3 70B (free)
- **Embeddings**: Sentence Transformers `all-MiniLM-L6-v2` (local)
- **Vector DB**: ChromaDB (local, persistent)
- **Backend**: FastAPI + Python
- **Frontend**: React 18 + Vite
- **Database**: SQLite (metadata)
- **Document Parsing**: PyMuPDF, python-docx, BeautifulSoup4

## 🔌 API Reference

```
POST /api/documents/upload    Upload PDF/DOCX/TXT
POST /api/documents/url       Ingest URL
GET  /api/documents           List all documents
DELETE /api/documents/{id}    Delete document
GET  /api/documents/{id}/status  Check processing status

POST /api/query/ask           Ask a question (RAG)
POST /api/query/feedback      Submit feedback
GET  /api/query/analytics     Usage analytics
GET  /api/query/history       Query history

GET  /api/users               List users
PATCH /api/users/{id}         Update user profile
```

## 🌐 Slack Integration (Future)

The codebase is ready for real Slack integration. When you have a Slack workspace:

1. Create a Slack App at api.slack.com
2. Add `/ask`, `/summarize`, `/upload` slash commands
3. Set your `SLACK_BOT_TOKEN` and `SLACK_SIGNING_SECRET`
4. The backend exposes `/slack/events` and `/slack/commands` hooks

---

Built with ❤️ for hackathon · KnowledgeBot
