"""Adresses publiques de l'application, lues dans backend/.env.

Les valeurs par défaut conviennent au développement local ; en production, définissez-les
avec les vraies adresses (https://…), sinon les liens envoyés par e-mail pointeront vers localhost.
"""
import os
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parent.parent / ".env")


def _url(name: str, default: str) -> str:
    return (os.getenv(name) or default).strip().rstrip("/")


# Adresse de l'API, utilisée dans les liens de validation d'e-mail.
# Sur Vercel (VERCEL=1), l'API tourne en fonctions serverless : adresse publique fournie par
# VERCEL_PROJECT_PRODUCTION_URL (sans « https:// »). Sur Render : RENDER_EXTERNAL_URL.
ON_VERCEL = os.getenv("VERCEL") == "1"
_vercel_url = os.getenv("VERCEL_PROJECT_PRODUCTION_URL")
API_URL = _url(
    "API_URL",
    (f"https://{_vercel_url}" if _vercel_url else None) or os.getenv("RENDER_EXTERNAL_URL") or "http://localhost:8000",
)
# Adresse du site (frontend), utilisée dans les liens des e-mails et les redirections.
FRONT_URL = _url("FRONT_URL", "http://localhost:5173")
# Sites autorisés à appeler l'API depuis un navigateur (séparés par des virgules).
CORS_ORIGINS = [
    o.strip().rstrip("/")
    for o in (os.getenv("CORS_ORIGINS") or FRONT_URL).split(",")
    if o.strip()
]
# Adresse(s) de l'équipe prévenue(s) par e-mail à chaque signalement (séparées par des virgules).
# Vide : pas de notification, les signalements se lisent avec list_reports.py.
REPORTS_EMAILS = [e.strip() for e in (os.getenv("REPORTS_EMAIL") or "").split(",") if e.strip()]
# Compte(s) administrateur (e-mails séparés par des virgules) : voient la liste des inscrites
# dans leur profil. Défini seulement dans les variables d'environnement, jamais dans le code.
ADMIN_EMAILS = [e.strip().lower() for e in (os.getenv("ADMIN_EMAILS") or "").split(",") if e.strip()]
