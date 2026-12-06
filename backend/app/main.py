from fastapi import FastAPI, UploadFile, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from google.genai import errors as genai_errors
import psycopg2
from app.models import QuestionRequest, AnswerResponse
from app.database import get_connection, init_db
from app.chunker import chunk_document
from app.embeddings import get_embeddings_batch
from app.rag import ask

app = FastAPI(title="Document Q&A Bot")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Initialize database on startup
@app.on_event("startup")
def startup():
    init_db()


# Background task for document processing
def process_document(doc_id: int, content: str, filename: str):
    conn = get_connection()

    try:
        # Chunk the document
        chunks = chunk_document(content)
        if not chunks:
            raise ValueError("No text chunks extracted from document")

        # Generate embeddings in batch
        embeddings = get_embeddings_batch(chunks)

        # Store chunks with embeddings
        with conn.cursor() as cur:
            for i, (chunk, embedding) in enumerate(zip(chunks, embeddings)):
                cur.execute(
                    """INSERT INTO chunks (document_id, content, embedding, chunk_index)
                       VALUES (%s, %s, %s, %s)""",
                    (doc_id, chunk, embedding, i),
                )

            # Mark document as ready
            cur.execute(
                "UPDATE documents SET status = 'ready' WHERE id = %s",
                (doc_id,),
            )

        conn.commit()
        print(f"Processed {filename}: {len(chunks)} chunks")

    except Exception as e:
        conn.rollback()
        with conn.cursor() as cur:
            cur.execute(
                "UPDATE documents SET status = 'failed' WHERE id = %s",
                (doc_id,),
            )
        conn.commit()
        print(f"Failed to process {filename}: {e}")

    finally:
        conn.close()


@app.post("/upload")
async def upload_document(file: UploadFile, background_tasks: BackgroundTasks):
    """Upload a document for processing (replaces existing doc with same filename)."""
    if not file.filename:
        raise HTTPException(400, "Filename is required")

    # Validate file type
    allowed_types = [".txt", ".md", ".pdf"]
    if not any(file.filename.endswith(t) for t in allowed_types):
        raise HTTPException(400, f"File type not supported. Use: {allowed_types}")

    # Read content
    content = await file.read()

    # Handle different file types
    if file.filename.endswith(".pdf"):
        # You'd use PyPDF2 or pdfplumber here
        # For simplicity, assuming text extraction is done
        text = content.decode("utf-8", errors="ignore")
    else:
        text = content.decode("utf-8")

    if not text.strip():
        raise HTTPException(400, "Uploaded document is empty")

    # Replace any previous upload with the same filename (CASCADE deletes old chunks)
    conn = get_connection()
    try:
        with conn.cursor() as cur:
            cur.execute("DELETE FROM documents WHERE filename = %s", (file.filename,))
            cur.execute(
                "INSERT INTO documents (filename) VALUES (%s) RETURNING id",
                (file.filename,),
            )
            doc_id = cur.fetchone()["id"]
        conn.commit()
    finally:
        conn.close()

    # Process in background
    background_tasks.add_task(process_document, doc_id, text, file.filename)

    return {"message": "Document uploaded", "document_id": doc_id, "status": "processing"}


@app.get("/documents")
async def list_documents():
    """List all uploaded documents and their status."""
    conn = get_connection()
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT id, filename, status, created_at FROM documents ORDER BY created_at DESC")
            docs = cur.fetchall()
    finally:
        conn.close()
    return docs


@app.delete("/documents/{doc_id}")
async def delete_document(doc_id: int):
    """Delete a document and its chunks."""
    conn = get_connection()
    try:
        with conn.cursor() as cur:
            cur.execute("DELETE FROM documents WHERE id = %s RETURNING id", (doc_id,))
            deleted = cur.fetchone()
        conn.commit()
    finally:
        conn.close()

    if not deleted:
        raise HTTPException(404, "Document not found")
    return {"message": "Document deleted", "document_id": doc_id}


@app.post("/ask", response_model=AnswerResponse)
async def ask_question(request: QuestionRequest):
    """Ask a question about the uploaded documents."""
    try:
        result = ask(request.question, request.chat_history)
    except genai_errors.APIError as e:
        print(f"GenAI API error on /ask: {e.code} {e.status} - {e.message}")
        if e.code == 429:
            raise HTTPException(
                status_code=429,
                detail="AI service rate limit reached. Please try again shortly.",
            )
        if e.code in {500, 502, 503, 504}:
            raise HTTPException(
                status_code=503,
                detail="AI service is temporarily unavailable due to high demand. Please try again shortly.",
            )
        raise HTTPException(
            status_code=502,
            detail=f"AI service error: {e.message or e.status or 'Request failed'}",
        )
    except psycopg2.Error as e:
        print(f"Database error on /ask: {e}")
        raise HTTPException(
            status_code=503,
            detail="Database is temporarily unavailable.",
        )

    return AnswerResponse(
        answer=result["answer"],
        sources=result["sources"],
    )