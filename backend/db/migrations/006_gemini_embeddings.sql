-- Vecteurs calculés par l'API Gemini (gemini-embedding-2, 1024 dimensions), à côté de ceux de BGE-M3.
-- La colonne utilisée dépend de EMBEDDING_PROVIDER (app/rag.py) ; remplissage : python embed_corpus.py.
ALTER TABLE rag.chunks ADD COLUMN IF NOT EXISTS embedding_gemini vector(1024);
ALTER TABLE rag.chunks ALTER COLUMN embedding DROP NOT NULL;
CREATE INDEX IF NOT EXISTS chunks_embedding_gemini_idx ON rag.chunks USING hnsw (embedding_gemini vector_cosine_ops);
