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
# Sur Render, RENDER_EXTERNAL_URL (fourni automatiquement) donne l'adresse publique du service.
API_URL = _url("API_URL", os.getenv("RENDER_EXTERNAL_URL") or "http://localhost:8000")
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
