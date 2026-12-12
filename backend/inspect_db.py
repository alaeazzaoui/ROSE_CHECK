import re
from pathlib import Path

import psycopg

env = Path(".env").read_text(encoding="utf-8")
url = re.search(r"^DATABASE_URL=(.+)$", env, re.M).group(1).strip().strip('"')

with psycopg.connect(url) as conn:
    for table in ("documents", "chunks"):
        print(f"=== rag.{table} ===")
        for row in conn.execute(
            """SELECT column_name, data_type, is_nullable, column_default
               FROM information_schema.columns
               WHERE table_schema = 'rag' AND table_name = %s
               ORDER BY ordinal_position""",
            (table,),
        ):
            print(row)
        for row in conn.execute(
            """SELECT conname, pg_get_constraintdef(oid)
               FROM pg_constraint
               WHERE conrelid = %s::regclass""",
            (f"rag.{table}",),
        ):
            print(row)