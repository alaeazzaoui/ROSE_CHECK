"""Prépare la base de production (ex. Neon) à partir de la base locale.

    python deploy_db.py "postgresql://...neon.tech/neondb?sslmode=require"

1. Crée le schéma (db/schema.sql) si la base cible est vide.
2. Copie les données de référence depuis la base locale (DATABASE_URL du .env) :
   documents et passages du corpus (avec leurs vecteurs), réponses prédéfinies, centres, unités mobiles.
   Les PDF du corpus ne sont pas dans le dépôt : copier les passages évite de les réimporter.
3. Ne copie AUCUNE donnée personnelle (comptes, examens, rendez-vous, notes, interactions…).

Sans danger si on le relance : une table cible déjà remplie est laissée telle quelle.
L'adresse de la base cible n'est ni affichée en entier ni enregistrée."""
import os
import sys
from pathlib import Path

import psycopg
from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parent
load_dotenv(ROOT / ".env")

# Ordre imposé par les clés étrangères (les passages référencent les documents).
TABLES = [
    "rag.documents",
    "rag.chunks",
    "rag.predefined_answers",
    "app.centers",
    "app.mobile_units",
]


def columns(conn, table: str) -> list[str]:
    schema, name = table.split(".")
    rows = conn.execute(
        """SELECT column_name FROM information_schema.columns
           WHERE table_schema = %s AND table_name = %s AND is_generated = 'NEVER'
           ORDER BY ordinal_position""",
        (schema, name),
    ).fetchall()
    return [r[0] for r in rows]


def main() -> None:
    if len(sys.argv) != 2 or not sys.argv[1].startswith("postgres"):
        sys.exit('Usage : python deploy_db.py "postgresql://utilisateur:motdepasse@hote/base?sslmode=require"')
    target_url = sys.argv[1]
    source_url = os.environ["DATABASE_URL"]
    host = target_url.split("@")[-1].split("/")[0]
    if target_url == source_url:
        sys.exit("La base cible est la base locale : rien à faire.")
    print(f"Base cible : {host}")

    with psycopg.connect(source_url) as src, psycopg.connect(target_url) as dst:
        exists = dst.execute("SELECT to_regclass('app.users') IS NOT NULL").fetchone()[0]
        if exists:
            print("1. Schéma déjà présent : conservé.")
        else:
            dst.execute((ROOT / "db" / "schema.sql").read_text(encoding="utf-8"))
            dst.commit()
            print("1. Schéma créé.")

        print("2. Données de référence :")
        for table in TABLES:
            if dst.execute(f"SELECT EXISTS (SELECT 1 FROM {table})").fetchone()[0]:
                print(f"   {table:24s} déjà rempli : conservé")
                continue
            # Colonnes communes aux deux bases (au cas où l'une aurait une migration d'avance).
            cols = [c for c in columns(src, table) if c in set(columns(dst, table))]
            col_list = ", ".join(cols)
            with src.cursor().copy(f"COPY (SELECT {col_list} FROM {table}) TO STDOUT") as out, \
                    dst.cursor().copy(f"COPY {table} ({col_list}) FROM STDIN") as into:
                for data in out:
                    into.write(data)
            n = dst.execute(f"SELECT count(*) FROM {table}").fetchone()[0]
            print(f"   {table:24s} {n} lignes copiées")
        # COPY écrit les identifiants tels quels : on recale la séquence des passages.
        dst.execute(
            "SELECT setval(pg_get_serial_sequence('rag.chunks', 'id'), COALESCE(MAX(id), 1)) FROM rag.chunks"
        )
        dst.commit()

        counts = {t: dst.execute(f"SELECT count(*) FROM {t}").fetchone()[0] for t in TABLES}
        users = dst.execute("SELECT count(*) FROM app.users").fetchone()[0]
    print("3. Vérification :", ", ".join(f"{t} = {n}" for t, n in counts.items()), f"| comptes = {users}")


if __name__ == "__main__":
    main()
