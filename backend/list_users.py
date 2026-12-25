"""Lister les comptes inscrits (outil de l'équipe, en ligne de commande, jamais exposé en ligne).

    python list_users.py              # base locale (.env)
    python list_users.py --prod       # base de production (.env.vercel)
    python list_users.py --prod --resume   # seulement les chiffres, sans les e-mails

N'affiche que les informations du compte : aucune donnée de santé (auto-examens, journal, rendez-vous).
"""
import argparse
import os
import sys
from pathlib import Path

import psycopg
from dotenv import load_dotenv
from psycopg.rows import dict_row

sys.stdout.reconfigure(encoding="utf-8")  # accents corrects dans la console Windows
ROOT = Path(__file__).resolve().parent
parser = argparse.ArgumentParser()
parser.add_argument("--prod", action="store_true", help="utiliser la base de production (.env.vercel)")
parser.add_argument("--resume", action="store_true", help="afficher seulement les chiffres")
args = parser.parse_args()

# Charger le bon fichier AVANT d'importer app.security (qui lit ENC_KEY au chargement).
env_file = ROOT / (".env.vercel" if args.prod else ".env")
if not env_file.exists():
    sys.exit(f"Fichier introuvable : {env_file.name}")
load_dotenv(env_file, override=True)

from app.security import decrypt  # noqa: E402

AGES = {"lt45": "< 45 ans", "45_49": "45-49", "50_54": "50-54", "55plus": "55 +"}


def fmt(d):
    return d.astimezone().strftime("%d/%m/%Y %H:%M") if d else "-"


def main():
    with psycopg.connect(os.environ["DATABASE_URL"], row_factory=dict_row) as db:
        rows = db.execute(
            """SELECT email_enc, first_name_enc, language, age_band, email_verified_at, last_login_at, created_at
               FROM app.users ORDER BY created_at DESC"""
        ).fetchall()

    verified = sum(1 for r in rows if r["email_verified_at"])
    print(f"Base : {'PRODUCTION' if args.prod else 'locale'}")
    print(f"{len(rows)} compte(s), dont {verified} avec l'e-mail validé.\n")
    if args.resume or not rows:
        return

    print(f"{'Inscription':<17} {'E-mail':<34} {'Prénom':<14} {'Langue':<6} {'Âge':<9} {'Validé':<7} Dernière connexion")
    for r in rows:
        email = decrypt(bytes(r["email_enc"]))
        name = decrypt(bytes(r["first_name_enc"])) if r["first_name_enc"] else "-"
        print(
            f"{fmt(r['created_at']):<17} {email[:33]:<34} {name[:13]:<14} {r['language']:<6} "
            f"{AGES.get(r['age_band'], '-'):<9} {'oui' if r['email_verified_at'] else 'non':<7} {fmt(r['last_login_at'])}"
        )


if __name__ == "__main__":
    main()
