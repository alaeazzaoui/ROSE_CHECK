"""Calcule les vecteurs Gemini (gemini-embedding-2) des passages du corpus : colonne rag.chunks.embedding_gemini.

    python embed_corpus.py                 # base du .env (locale)
    python embed_corpus.py "<adresse>"     # autre base (ex. Neon), adresse jamais affichée
    python embed_corpus.py --all           # recalcule tout (sinon : seulement les passages sans vecteur)

Même texte que pour BGE-M3 (le contenu du passage), type de tâche RETRIEVAL_DOCUMENT.
Nécessite la migration 006 et GEMINI_API_KEY."""
import os
import sys
import time
from pathlib import Path

import psycopg
from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parent
load_dotenv(ROOT / ".env")

from app.rag import EmbeddingError, gemini_embed  # noqa: E402

# Offre gratuite de Gemini : quota par minute. Petits lots, courte pause, et une minute d'attente si le quota
# est atteint (erreur 429).
BATCH = 20
PAUSE_S = 4


def embed_with_retry(texts: list[str]) -> list[list[float]]:
    for attempt in range(6):
        try:
            return gemini_embed(texts, "RETRIEVAL_DOCUMENT")
        except EmbeddingError as e:
            if "429" not in str(e) or attempt == 5:
                raise
            print("  quota par minute atteint : pause de 60 s", flush=True)
            time.sleep(60)
    raise EmbeddingError("quota")


def main() -> None:
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    recompute = "--all" in sys.argv
    url = args[0] if args else os.environ["DATABASE_URL"]
    print("Base :", url.split("@")[-1].split("/")[0])

    with psycopg.connect(url) as db:
        where = "" if recompute else "WHERE embedding_gemini IS NULL"
        rows = db.execute(f"SELECT id, content FROM rag.chunks {where} ORDER BY id").fetchall()
        print(f"{len(rows)} passage(s) à calculer")
        for i in range(0, len(rows), BATCH):
            batch = rows[i:i + BATCH]
            vectors = embed_with_retry([r[1] for r in batch])
            with db.cursor() as cur:
                cur.executemany(
                    "UPDATE rag.chunks SET embedding_gemini = %s::vector WHERE id = %s",
                    [("[" + ",".join(f"{x:.7f}" for x in v) + "]", r[0]) for v, r in zip(vectors, batch)],
                )
            db.commit()
            print(f"  {min(i + BATCH, len(rows))}/{len(rows)}", flush=True)
            time.sleep(PAUSE_S)
        total, done = db.execute(
            "SELECT count(*), count(embedding_gemini) FROM rag.chunks"
        ).fetchone()
    print(f"Terminé : {done}/{total} passages ont un vecteur Gemini")


if __name__ == "__main__":
    main()
