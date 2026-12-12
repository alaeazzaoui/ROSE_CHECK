import json
import os
from pathlib import Path

import psycopg
from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parent
load_dotenv(ROOT / ".env")

JSON_PATH = ROOT.parent / "corpus" / "corpus_index.json"
VALIDATED_BY = "Alae AZZAOUI"
SOURCE_TYPES = {"health_professional", "guideline", "official_guide", "educational"}
LANGUAGES = {"fr", "ar", "en"}

data = json.loads(JSON_PATH.read_text(encoding="utf-8"))
assert data["dimension"] == 1024, "Dimension inattendue"

for d in data["documents"]:
    assert d["source_type"] in SOURCE_TYPES, f"source_type invalide : {d['file']}"
    assert d["language"] in LANGUAGES, f"language invalide : {d['file']}"

by_file = {}
for c in data["chunks"]:
    by_file.setdefault(c["document"], []).append(c)

with psycopg.connect(os.environ["DATABASE_URL"]) as conn:
    with conn.cursor() as cur:
        # Remplace l'ancien corpus (les passages partent avec, par cascade)
        cur.execute("DELETE FROM rag.documents")

        for d in data["documents"]:
            chunks = by_file.get(d["file"], [])
            cur.execute(
                """INSERT INTO rag.documents
                     (title, source_type, source_org, language, version, checksum,
                      status, validated_by, validated_at)
                   VALUES (%s, %s, %s, %s, %s, %s, 'validated', %s, CURRENT_DATE)
                   RETURNING id""",
                (d["title"], d["source_type"], d["org"], d["language"],
                 d.get("version"), d.get("checksum"), VALIDATED_BY),
            )
            doc_id = cur.fetchone()[0]

            for i, c in enumerate(chunks):
                vector = "[" + ",".join(str(x) for x in c["embedding"]) + "]"
                metadata = {
                    "page": c.get("page"),
                    "page_label": c.get("page_label"),
                    "file": d["file"],
                    "url": d.get("url"),
                }
                cur.execute(
                    """INSERT INTO rag.chunks
                         (document_id, chunk_index, content, language, token_count,
                          embedding, metadata)
                       VALUES (%s, %s, %s, %s, %s, %s::vector, %s::jsonb)""",
                    (doc_id, i, c["content"], c["language"], c.get("token_count"),
                     vector, json.dumps(metadata, ensure_ascii=False)),
                )
            print(f"{d['file']:40s} {len(chunks):4d} passages")

    conn.commit()

print(f"\nTerminé : {len(data['documents'])} documents, {len(data['chunks'])} passages")