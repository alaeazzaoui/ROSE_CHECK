import time
from typing import Annotated

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from app.auth import current_user_id
from app.database import get_db
from app.pipeline import run
from app.security import pseudo_id
from app.errors import api_error

router = APIRouter(prefix="/api/chat", tags=["chat"])


class ChatIn(BaseModel):
    message: str = Field(min_length=1, max_length=4000)
    # Questions précédentes de la conversation, envoyées par le navigateur (jamais stockées).
    history: list[Annotated[str, Field(max_length=4000)]] = Field(default_factory=list, max_length=10)


@router.post("/message")
def message(data: ChatIn, user_id: str = Depends(current_user_id), db=Depends(get_db)):
    start = time.perf_counter()

    consent = db.execute(
        """SELECT 1 FROM app.consents
           WHERE user_id = %s AND purpose = 'chatbot' AND granted AND revoked_at IS NULL""",
        (user_id,),
    ).fetchone()
    if consent is None:
        raise api_error(403, "consent_required", "Consentement requis")

    text = data.message.strip()
    if not text:
        raise api_error(400, "empty_message", "Message vide")

    res = run(db, text, data.history)

    # Seules des métadonnées sont stockées : jamais le texte du message ni la réponse.
    row = db.execute(
        """INSERT INTO app.interactions
             (user_id, pseudo_id, theme, language, alert_detected, guardrail, sources_count, latency_ms)
           VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
           RETURNING id""",
        (
            user_id, pseudo_id(user_id), res["theme"], res["language"],
            res["situation"] is not None, res["guardrail"], len(res["sources"]),
            int((time.perf_counter() - start) * 1000),
        ),
    ).fetchone()
    db.commit()

    return {
        "answer": res["answer"],
        "language": res["language"],
        "kind": res["kind"],
        "situation": res["situation"],
        "sources": res["sources"],
        "interaction_id": str(row["id"]),
    }