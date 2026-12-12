import re
import time
from pathlib import Path

import psycopg
from sentence_transformers import SentenceTransformer

env = Path(".env").read_text(encoding="utf-8")
url = re.search(r"^DATABASE_URL=(.+)$", env, re.M).group(1).strip().strip('"')

t0 = time.time()
model = SentenceTransformer("BAAI/bge-m3", device="cpu")
print(f"Chargement du modèle : {time.time() - t0:.0f} s")

questions = [
    "Comment faire l'auto-examen des seins ?",
    "ما هي علامات الإنذار لسرطان الثدي؟",
    "How often should I have a mammogram?",
    "Que signifie la classification BI-RADS ?",
    "Quelle est la capitale de la France ?",
]

with psycopg.connect(url) as conn:
    for q in questions:
        t = time.time()
        vec = model.encode(q, normalize_embeddings=True)
        encode_ms = (time.time() - t) * 1000
        literal = "[" + ",".join(str(float(x)) for x in vec) + "]"
        rows = conn.execute(
            """SELECT 1 - (c.embedding <=> %s::vector) AS score, d.source_org,
                      c.metadata->>'page', left(c.content, 70)
               FROM rag.chunks c JOIN rag.documents d ON d.id = c.document_id
               WHERE d.status = 'validated'
               ORDER BY c.embedding <=> %s::vector
               LIMIT 3""",
            (literal, literal),
        ).fetchall()
        print(f"\n=== {q}  (encodage : {encode_ms:.0f} ms)")
        for score, org, page, text in rows:
            print(f"  {score:.3f} | {org} p.{page} | {text}")