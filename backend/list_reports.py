"""Lire et traiter les signalements de problèmes (outil de l'équipe, en ligne de commande).

    python list_reports.py                      # signalements non résolus
    python list_reports.py --all                # tous
    python list_reports.py --status <id> resolved   # changer le statut (new, in_progress, resolved)
"""
import argparse
import os
from pathlib import Path

import psycopg
from dotenv import load_dotenv
from psycopg.rows import dict_row

load_dotenv(Path(__file__).resolve().parent / ".env")

from app.security import decrypt  # noqa: E402

LABELS = {
    "wrong_answer": "Réponse incorrecte",
    "bug": "Bug",
    "display": "Affichage",
    "account": "Compte / connexion",
    "other": "Autre",
}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--all", action="store_true", help="inclure les signalements résolus")
    parser.add_argument("--status", nargs=2, metavar=("ID", "STATUT"))
    args = parser.parse_args()

    with psycopg.connect(os.environ["DATABASE_URL"], row_factory=dict_row) as db:
        if args.status:
            report_id, status = args.status
            row = db.execute(
                """UPDATE app.problem_reports
                   SET status = %s, resolved_at = CASE WHEN %s = 'resolved' THEN now() END
                   WHERE id = %s RETURNING id""",
                (status, status, report_id),
            ).fetchone()
            db.commit()
            print("Statut mis à jour." if row else "Signalement introuvable.")
            return

        rows = db.execute(
            """SELECT r.id, r.category, r.description_enc, r.page, r.language, r.status, r.created_at,
                      r.user_agent, r.user_id IS NOT NULL AS with_account,
                      i.theme, i.guardrail, i.sources_count, i.language AS answer_language
               FROM app.problem_reports r
               LEFT JOIN app.interactions i ON i.id = r.interaction_id
               WHERE %s OR r.status <> 'resolved'
               ORDER BY r.created_at DESC""",
            (args.all,),
        ).fetchall()

    if not rows:
        print("Aucun signalement.")
    for r in rows:
        print(f"[{r['status']}] {r['created_at']:%Y-%m-%d %H:%M}  {LABELS[r['category']]}  ({r['language']})  {r['id']}")
        print(f"    page : {r['page'] or '-'}   compte : {'oui' if r['with_account'] else 'non'}")
        if r["theme"]:
            print(f"    réponse signalée : thème {r['theme']}, garde-fou {r['guardrail']}, "
                  f"{r['sources_count']} source(s), langue {r['answer_language']}")
        print(f"    {decrypt(bytes(r['description_enc']))}")
        print(f"    navigateur : {r['user_agent'][:90]}\n")


if __name__ == "__main__":
    main()
