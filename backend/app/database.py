import os
import psycopg2
from psycopg2.extras import RealDictCursor
from dotenv import load_dotenv

load_dotenv()


def get_connection():
    return psycopg2.connect(
        os.getenv("DATABASE_URL"),
        cursor_factory=RealDictCursor,
    )


def init_db():
    conn = get_connection()
    try:
        with conn.cursor() as cur:
            # Enable pgvector
            cur.execute("CREATE EXTENSION IF NOT EXISTS vector")

            # Document table
            cur.execute("""
                CREATE TABLE IF NOT EXISTS documents (
                    id SERIAL PRIMARY KEY,
                    filename TEXT NOT NULL,
                    status TEXT DEFAULT 'processing',
                    created_at TIMESTAMP DEFAULT NOW()
                )
            """)

            # Chunks table with embeddings
            cur.execute("""
                CREATE TABLE IF NOT EXISTS chunks (
                    id SERIAL PRIMARY KEY,
                    document_id INTEGER REFERENCES documents(id) ON DELETE CASCADE,
                    content TEXT NOT NULL,
                    embedding vector(1536),
                    chunk_index INTEGER
                )
            """)

            # Prefer HNSW over IVFFlat: HNSW works accurately even when created on an empty table
            cur.execute("SELECT 1 FROM pg_am WHERE amname = 'hnsw'")
            supports_hnsw = cur.fetchone() is not None

            if supports_hnsw:
                cur.execute("""
                    SELECT indexdef FROM pg_indexes
                    WHERE tablename = 'chunks' AND indexname = 'chunks_embeddings_idx'
                """)
                existing_idx = cur.fetchone()
                if existing_idx and "ivfflat" in existing_idx["indexdef"].lower():
                    cur.execute("DROP INDEX IF EXISTS chunks_embeddings_idx")

                cur.execute("""
                    CREATE INDEX IF NOT EXISTS chunks_embeddings_idx
                    ON chunks USING hnsw (embedding vector_cosine_ops)
                """)
            else:
                cur.execute("""
                    CREATE INDEX IF NOT EXISTS chunks_embeddings_idx
                    ON chunks USING ivfflat (embedding vector_cosine_ops)
                    WITH (lists = 100)
                """)

        conn.commit()
    finally:
        conn.close()