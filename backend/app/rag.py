"""Recherche des passages pertinents dans les sources validées (pgvector)."""
import os
import threading
from pathlib import Path

# Le modèle est déjà en cache : mode hors-ligne (démarrage plus rapide, aucun appel réseau).
os.environ.setdefault("HF_HUB_OFFLINE", "1")

from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parent.parent / ".env")

MODEL_NAME = "BAAI/bge-m3"
SIMILARITY_THRESHOLD = 0.555  # calibré sur 16 questions (Colab, cellule 9)
TOP_K = 5

_model = None
_lock = threading.Lock()


def get_model():
    """Charge BGE-M3 à la première utilisation (5 à 15 s), puis le réutilise."""
    global _model
    if _model is None:
        with _lock:
            if _model is None:
                from sentence_transformers import SentenceTransformer

                _model = SentenceTransformer(MODEL_NAME)
    return _model


def encode(text: str) -> list[float]:
    return get_model().encode(text, normalize_embeddings=True).tolist()


def search(db, question: str, top_k: int = TOP_K) -> list[dict]:
    """Renvoie les passages les plus proches (documents validés uniquement)."""
    vector = "[" + ",".join(f"{x:.6f}" for x in encode(question)) + "]"
    rows = db.execute(
        """SELECT c.content, c.language, c.metadata,
                  d.title, d.source_org,
                  1 - (c.embedding <=> %s::vector) AS score
           FROM rag.chunks c
           JOIN rag.documents d ON d.id = c.document_id
           WHERE d.status = 'validated'
           ORDER BY c.embedding <=> %s::vector
           LIMIT %s""",
        (vector, vector, top_k),
    ).fetchall()
    return [
        {
            "content": r["content"],
            "language": r["language"],
            "title": r["title"],
            "org": r["source_org"],
            "page_label": (r["metadata"] or {}).get("page_label"),
            "url": (r["metadata"] or {}).get("url"),
            "score": float(r["score"]),
        }
        for r in rows
    ]


def relevant(passages: list[dict]) -> list[dict]:
    """Garde les passages au-dessus du seuil. Liste vide = hors périmètre."""
    return [p for p in passages if p["score"] >= SIMILARITY_THRESHOLD]


if __name__ == "__main__":
    import time

    import psycopg
    from psycopg.rows import dict_row

    questions = [
        "Comment faire l'auto-examen des seins ?",
        "كيف أقوم بالفحص الذاتي للثدي؟",
        "Is breast pain a sign of cancer?",
        "Quelle est la capitale de la France ?",
        "Comment faire une chimiothérapie pour un cancer du sein ?",
    ]
    with psycopg.connect(os.environ["DATABASE_URL"], row_factory=dict_row) as conn:
        start = time.time()
        get_model()
        print(f"Chargement du modèle : {time.time() - start:.0f} s")
        for q in questions:
            start = time.time()
            found = search(conn, q)
            kept = relevant(found)
            print(f"\n=== {q}  ({(time.time() - start) * 1000:.0f} ms)")
            print(f"  -> {len(kept)} passage(s) au-dessus du seuil {SIMILARITY_THRESHOLD}")
            for p in found[:3]:
                mark = "OK " if p["score"] >= SIMILARITY_THRESHOLD else "-- "
                print(f"  {mark}{p['score']:.3f} | {p['org'][:30]} {p['page_label']}")