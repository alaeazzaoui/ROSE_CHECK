import re
from pathlib import Path

import psycopg

env = Path(".env").read_text(encoding="utf-8")
url = re.search(r"^DATABASE_URL=(.+)$", env, re.M).group(1).strip().strip('"')

with psycopg.connect(url) as conn:
    conn.execute(
        """UPDATE rag.predefined_answers
           SET status = 'validated', validated_by = %s, validated_at = CURRENT_DATE
           WHERE status = 'draft'""",
        ("Alae AZZAOUI",),
    )
    for row in conn.execute(
        "SELECT situation, language, status, validated_by, validated_at "
        "FROM rag.predefined_answers ORDER BY situation, language"
    ):
        print(row)