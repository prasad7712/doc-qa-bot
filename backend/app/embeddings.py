from dotenv import load_dotenv
from google import genai
from google.genai import types

load_dotenv()

client = genai.Client()

EMBEDDING_MODEL = "gemini-embedding-001"
EMBEDDING_DIM = 1536
MAX_BATCH_SIZE = 100


def get_embedding(text: str, task_type: str = "RETRIEVAL_QUERY") -> list[float]:
    """Generate an embedding for a single text (defaults to query retrieval)."""
    response = client.models.embed_content(
        model=EMBEDDING_MODEL,
        contents=text,
        config=types.EmbedContentConfig(
            output_dimensionality=EMBEDDING_DIM,
            task_type=task_type,
        ),
    )
    return response.embeddings[0].values


def get_embeddings_batch(
    texts: list[str],
    task_type: str = "RETRIEVAL_DOCUMENT",
    batch_size: int = MAX_BATCH_SIZE,
) -> list[list[float]]:
    """Generate embeddings for multiple texts in safe API batch sizes."""
    if not texts:
        return []

    embeddings: list[list[float]] = []
    for i in range(0, len(texts), batch_size):
        batch = texts[i : i + batch_size]
        response = client.models.embed_content(
            model=EMBEDDING_MODEL,
            contents=batch,
            config=types.EmbedContentConfig(
                output_dimensionality=EMBEDDING_DIM,
                task_type=task_type,
            ),
        )
        embeddings.extend(item.values for item in response.embeddings)

    return embeddings