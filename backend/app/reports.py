"""Signaler un problème : ouvert avec ou sans compte (une testeuse peut ne pas réussir à se connecter).

Respect de la vie privée : le texte des conversations n'est jamais stocké. Pour une réponse du chatbot,
on ne garde que l'identifiant de l'interaction (thème, langue, garde-fou déclenché…), pas le message.
La description libre est chiffrée comme les autres textes saisis par l'utilisatrice."""
import time
import uuid
from collections import defaultdict, deque
from typing import Literal

from fastapi import APIRouter, BackgroundTasks, Depends, Request
from pydantic import BaseModel, Field, field_validator

from app.auth import optional_user_id
from app.config import ON_VERCEL, REPORTS_EMAILS
from app.database import get_db
from app.errors import api_error
from app.mailer import send_email
from app.security import encrypt

router = APIRouter(prefix="/api/reports", tags=["reports"])

# Limite simple contre les envois en rafale : 5 signalements par adresse IP et par 10 minutes.
# En mémoire : suffisant pour ce projet. Sur Vercel, chaque instance a sa propre mémoire : la limite reste
# indicative (une base partagée ou Redis la rendrait stricte).
MAX_REPORTS = 5
WINDOW_S = 600
_recent: dict[str, deque] = defaultdict(deque)


def client_ip(request: Request) -> str:
    """Adresse IP de la personne. Sur Vercel, l'API est derrière le proxy de Vercel, qui écrit l'adresse réelle
    dans X-Forwarded-For (et remplace toute valeur envoyée par le navigateur). Ailleurs, uvicorn s'en charge
    (--proxy-headers) ; en local, l'en-tête n'est pas pris en compte, car n'importe qui pourrait l'inventer."""
    if ON_VERCEL:
        forwarded = request.headers.get("x-forwarded-for", "").split(",")[0].strip()
        if forwarded:
            return forwarded
    return request.client.host if request.client else "inconnu"


def _rate_limited(key: str) -> bool:
    now = time.monotonic()
    hits = _recent[key]
    while hits and now - hits[0] > WINDOW_S:
        hits.popleft()
    if len(hits) >= MAX_REPORTS:
        return True
    hits.append(now)
    return False


LABELS = {
    "wrong_answer": "Réponse du chatbot",
    "bug": "Quelque chose ne marche pas",
    "display": "Affichage",
    "account": "Compte / connexion",
    "other": "Autre",
}


def notify_team(report_id: str, data: "ReportIn", with_account: bool, answer: dict | None) -> None:
    """Prévient l'équipe par e-mail. Lancé après la réponse : un échec d'envoi n'empêche pas le signalement.
    Le message ne contient ni l'adresse e-mail ni l'identifiant de la personne."""
    lines = [
        f"Catégorie : {LABELS[data.category]}",
        f"Page : {data.page or '-'}",
        f"Langue : {data.language}",
        f"Envoyé {'avec' if with_account else 'sans'} compte",
    ]
    if answer:
        lines.append(f"Réponse signalée : thème {answer['theme']}, garde-fou {answer['guardrail']}, "
                     f"{answer['sources_count']} source(s)")
    lines += ["", "Description :", data.description, "", f"Référence : {report_id}",
              f"Suivi : python list_reports.py --status {report_id} resolved"]
    for to in REPORTS_EMAILS:
        if not send_email(to, f"[RoseCheck] Signalement : {LABELS[data.category]}", "\n".join(lines)):
            print(f"Notification du signalement {report_id} non envoyée", flush=True)


class ReportIn(BaseModel):
    category: Literal["wrong_answer", "bug", "display", "account", "other"]
    description: str = Field(min_length=1, max_length=2000)
    page: str = Field(default="", max_length=200)
    language: Literal["fr", "ar", "en"] = "fr"
    interaction_id: uuid.UUID | None = None

    @field_validator("description")
    @classmethod
    def not_blank(cls, v: str) -> str:
        v = v.strip()
        if len(v) < 5:
            raise ValueError("description trop courte")
        return v

    @field_validator("page")
    @classmethod
    def path_only(cls, v: str) -> str:
        # On garde le chemin sans les paramètres (un lien de réinitialisation contient un jeton).
        return v.split("?")[0].split("#")[0]


@router.post("")
def create_report(
    data: ReportIn,
    request: Request,
    background: BackgroundTasks,
    user_id: str | None = Depends(optional_user_id),
    db=Depends(get_db),
):
    if _rate_limited(user_id or client_ip(request)):
        raise api_error(429, "too_many_reports", "Trop de signalements, réessayez plus tard")

    interaction_id, answer = None, None
    if data.interaction_id and user_id:
        # Une interaction n'est rattachée que si elle appartient bien à la personne connectée.
        answer = db.execute(
            "SELECT id, theme, guardrail, sources_count FROM app.interactions WHERE id = %s AND user_id = %s",
            (data.interaction_id, user_id),
        ).fetchone()
        interaction_id = answer["id"] if answer else None

    row = db.execute(
        """INSERT INTO app.problem_reports
             (user_id, interaction_id, category, description_enc, page, language, user_agent)
           VALUES (%s, %s, %s, %s, %s, %s, %s)
           RETURNING id""",
        (
            user_id,
            interaction_id,
            data.category,
            encrypt(data.description),
            data.page,
            data.language,
            request.headers.get("user-agent", "")[:300],
        ),
    ).fetchone()
    db.commit()
    if REPORTS_EMAILS:
        if ON_VERCEL:
            # Rien ne garantit qu'une fonction Vercel continue après la réponse : on envoie avant de répondre.
            notify_team(str(row["id"]), data, user_id is not None, answer)
        else:
            background.add_task(notify_team, str(row["id"]), data, user_id is not None, answer)
    return {"id": str(row["id"]), "message": "Merci, votre signalement a bien été envoyé"}
