from dotenv import load_dotenv
from google import genai
from google.genai import errors as genai_errors
from google.genai import types
from app.database import get_connection
from app.embeddings import get_embedding

load_dotenv()
client = genai.Client()

MODEL_FALLBACK_CHAIN = [
    {
        "model": "gemini-3.8-flash",
        "thinking_config": types.ThinkingConfig(thinking_level=types.ThinkingLevel.LOW),
    },
    {
        "model": "gemini-3.5-flash-lite",
        "thinking_config": types.ThinkingConfig(thinking_level=types.ThinkingLevel.LOW),
    },
]
RETRYABLE_STATUS_CODES = {429, 500, 502, 503, 504}

SYSTEM_PROMPT = """You are a helpful assistant that answers questions based on the provided documents.

RULES:
- Only answer based on the provided context
- If the context doesn't contain the answer, say so
- Be clear, structured, and complete (do not omit steps or phases present in the context)
- Mention which document(s) the information came from
- If asked a follow-up question, use the conversation history for context"""


def retrieve_context(query: str, top_k: int = 8, threshold: float = 0.45) -> list[dict]:
    """Find relevant chunks for a query and sort them in document order."""
    query_embedding = get_embedding(query, task_type="RETRIEVAL_QUERY")
    conn = get_connection()

    try:
        with conn.cursor() as cur:
            cur.execute("""
                SELECT
                    c.content,
                    d.filename,
                    c.chunk_index,
                    1 - (c.embedding <=> %s::vector) AS similarity
                FROM chunks c
                JOIN documents d ON c.document_id = d.id
                WHERE d.status = 'ready'
                  AND 1 - (c.embedding <=> %s::vector) >= %s
                ORDER BY c.embedding <=> %s::vector
                LIMIT %s
            """, (query_embedding, query_embedding, threshold, query_embedding, top_k))

            results = [
                {
                    "content": row["content"],
                    "source": row["filename"],
                    "chunk_index": row["chunk_index"],
                    "similarity": float(row["similarity"]),
                }
                for row in cur.fetchall()
            ]
    finally:
        conn.close()

    # Re-order retrieved chunks by document and chunk position so multi-part sections read naturally
    results.sort(key=lambda r: (r["source"], r["chunk_index"] or 0))
    return results


def generate_answer(query: str, context_chunks: list[dict], chat_history: list = None) -> str:
    """Generate answer using retrieved context."""
    if not context_chunks:
        return "I couldn't find relevant information in the uploaded documents to answer your question."

    # Build context string
    context = "\n\n---\n\n".join(
        f"[Source: {c['source']}]\n{c['content']}"
        for c in context_chunks
    )

    # Build conversation contents for Gemini
    contents = []

    # Add chat history for follow-ups (map OpenAI's "assistant" role to "model")
    if chat_history:
        for msg in chat_history[-4:]:  # Last 2 exchanges
            role = "model" if msg["role"] == "assistant" else "user"
            contents.append(
                types.Content(
                    role=role,
                    parts=[types.Part.from_text(text=msg["content"])],
                )
            )

    # Add current query with context
    contents.append(
        types.Content(
            role="user",
            parts=[
                types.Part.from_text(
                    text=f"""Based on these documents:

{context}

---

Question: {query}"""
                )
            ],
        )
    )

    response = _generate_with_fallback(contents)

    if response.candidates:
        finish_reason = response.candidates[0].finish_reason
        if finish_reason and str(finish_reason).endswith("MAX_TOKENS"):
            print(f"Warning: response truncated (finish_reason={finish_reason})")

    return response.text or "I could not generate an answer from the retrieved context."


def _generate_with_fallback(contents: list[types.Content]) -> types.GenerateContentResponse:
    """Call Gemini using MODEL_FALLBACK_CHAIN, failing over quickly on transient errors."""
    last_error: genai_errors.APIError | None = None

    for idx, entry in enumerate(MODEL_FALLBACK_CHAIN):
        model_name = entry["model"]
        has_next = idx < len(MODEL_FALLBACK_CHAIN) - 1
        # Fail fast on primary models (1 attempt) so overloaded models fall back immediately
        retry_attempts = 1 if has_next else 2

        try:
            return client.models.generate_content(
                model=model_name,
                contents=contents,
                config=types.GenerateContentConfig(
                    system_instruction=SYSTEM_PROMPT,
                    temperature=0.3,
                    max_output_tokens=4096,
                    # Keep thinking lightweight so reasoning tokens don't starve the visible answer
                    thinking_config=entry["thinking_config"],
                    http_options=types.HttpOptions(
                        timeout=30000,
                        retry_options=types.HttpRetryOptions(
                            attempts=retry_attempts,
                            initial_delay=0.5,
                        ),
                    ),
                ),
            )
        except genai_errors.APIError as e:
            last_error = e
            if e.code in RETRYABLE_STATUS_CODES and has_next:
                next_model = MODEL_FALLBACK_CHAIN[idx + 1]["model"]
                print(
                    f"Model '{model_name}' unavailable ({e.code} {e.status}); "
                    f"falling back to '{next_model}'"
                )
                continue
            raise

    assert last_error is not None
    raise last_error


def ask(query: str, chat_history: list = None) -> dict:
    """Main RAG function: retrieve and generate."""
    chunks = retrieve_context(query)
    answer = generate_answer(query, chunks, chat_history)

    return {
        "answer": answer,
        "sources": list(dict.fromkeys(c["source"] for c in chunks)),
        "chunks_used": len(chunks),
    }
