"""Recherche des passages pertinents dans les sources validées (pgvector).

Deux modèles d'embeddings, au choix par EMBEDDING_PROVIDER :
- "gemini" (par défaut) : API gemini-embedding-2, 1024 dimensions. Aucun modèle à charger : l'API tient
  dans un petit serveur gratuit (Render, 512 Mo). Vecteurs dans rag.chunks.embedding_gemini.
- "bge-m3" : modèle local BAAI/bge-m3 (sentence-transformers, ~3 Go de mémoire). Vecteurs dans
  rag.chunks.embedding. Utilisé pendant la mise au point et la première évaluation (76/77).
Le seuil de similarité dépend du modèle : chacun a été calibré sur le jeu d'évaluation."""
import json
import os
import threading
import time
import urllib.error
import urllib.request
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parent.parent / ".env")

PROVIDER = os.getenv("EMBEDDING_PROVIDER", "gemini").strip().lower()
if PROVIDER not in ("gemini", "bge-m3"):
    raise RuntimeError(f"EMBEDDING_PROVIDER inconnu : {PROVIDER} (gemini ou bge-m3)")

TOP_K = 5
DIMENSION = 1024
# Seuils de similarité, propres à chaque modèle (les échelles de scores diffèrent) :
# - bge-m3 : 0.555, calibré dans Colab sur 16 questions (avant l'évaluation) ;
# - gemini : 0.679, milieu de l'écart entre questions à traiter (min 0.751) et hors sujet (max 0.607)
#   du jeu d'évaluation (calibrate_threshold.py). Calibré sur ce même jeu : à confirmer sur d'autres questions.
THRESHOLDS = {"bge-m3": 0.555, "gemini": 0.679}
SIMILARITY_THRESHOLD = THRESHOLDS[PROVIDER]
COLUMN = "embedding_gemini" if PROVIDER == "gemini" else "embedding"
MODEL_NAME = "gemini-embedding-2" if PROVIDER == "gemini" else "BAAI/bge-m3"

# ---------- BGE-M3 (local) ----------
_model = None
_lock = threading.Lock()


def get_model():
    """BGE-M3 : chargé à la première utilisation (5 à 15 s), puis réutilisé. Rien à faire avec Gemini."""
    global _model
    if PROVIDER != "bge-m3":
        return None
    if _model is None:
        with _lock:
            if _model is None:
                # Le modèle est déjà en cache : mode hors-ligne (démarrage plus rapide, aucun appel réseau).
                os.environ.setdefault("HF_HUB_OFFLINE", "1")
                from sentence_transformers import SentenceTransformer

                _model = SentenceTransformer("BAAI/bge-m3")
    return _model


# ---------- Gemini (API) ----------
GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-2:batchEmbedContents"


class EmbeddingError(Exception):
    pass


def gemini_embed(texts: list[str], task: str) -> list[list[float]]:
    """Vecteurs Gemini. task : RETRIEVAL_QUERY (question) ou RETRIEVAL_DOCUMENT (passage du corpus).
    Les deux types de tâche sont distincts : le modèle place questions et passages pour qu'ils se rapprochent."""
    body = {"requests": [
        {"model": "models/gemini-embedding-2", "content": {"parts": [{"text": t}]},
         "taskType": task, "outputDimensionality": DIMENSION}
        for t in texts
    ]}
    req = urllib.request.Request(
        GEMINI_URL, json.dumps(body).encode(),
        {"Content-Type": "application/json", "x-goog-api-key": os.environ["GEMINI_API_KEY"]},
    )
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                return [e["values"] for e in json.loads(r.read())["embeddings"]]
        except urllib.error.HTTPError as e:
            # 429 (quota par minute) ou 5xx : on réessaie après une courte pause.
            if e.code in (429, 500, 503) and attempt < 2:
                time.sleep(2 * (attempt + 1))
                continue
            raise EmbeddingError(f"Gemini embeddings HTTP {e.code}") from e
        except (urllib.error.URLError, TimeoutError) as e:
            if attempt < 2:
                time.sleep(1)
                continue
            raise EmbeddingError(f"Gemini embeddings injoignable : {e}") from e
    raise EmbeddingError("Gemini embeddings : échec")


def encode(text: str) -> list[float]:
    """Vecteur d'une question, avec le modèle choisi."""
    if PROVIDER == "gemini":
        return gemini_embed([text], "RETRIEVAL_QUERY")[0]
    return get_model().encode(text, normalize_embeddings=True).tolist()


def search(db, question: str, top_k: int = TOP_K) -> list[dict]:
    """Renvoie les passages les plus proches (documents validés uniquement)."""
    vector = "[" + ",".join(f"{x:.6f}" for x in encode(question)) + "]"
    rows = db.execute(
        f"""SELECT c.content, c.language, c.metadata,
                  d.title, d.source_org,
                  1 - (c.{COLUMN} <=> %s::vector) AS score
           FROM rag.chunks c
           JOIN rag.documents d ON d.id = c.document_id
           WHERE d.status = 'validated' AND c.{COLUMN} IS NOT NULL
           ORDER BY c.{COLUMN} <=> %s::vector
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