# DocQA Bot

A minimal RAG (Retrieval-Augmented Generation) Document Q&A app built with FastAPI, PostgreSQL (`pgvector`), Google Gemini, and Next.js.

## Structure

- `backend/` — FastAPI API, Markdown-aware chunker, Gemini embeddings & Q&A, `pgvector` storage
- `frontend/` — Next.js + Tailwind CSS UI for uploading documents and chatting

## Prerequisites

- Python 3.11+
- Node.js 18+
- PostgreSQL with the `pgvector` extension enabled
- A Gemini API key

## Running Locally

### 1. Backend

Create `backend/.env`:

```env
DATABASE_URL=postgresql://user:password@localhost:5432/your_db
GEMINI_API_KEY=your_gemini_api_key
```

Install dependencies and start the API server:

```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload
```

The API runs on `http://127.0.0.1:8000`.

### 2. Frontend

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:3000`.

## API Endpoints

- `POST /upload` — Upload a `.md`, `.txt`, or `.pdf` file
- `GET /documents` — List uploaded documents and indexing status
- `DELETE /documents/{doc_id}` — Delete a document and its chunks
- `POST /ask` — Ask a question (`{ "question": "...", "chat_history": [...] }`)
