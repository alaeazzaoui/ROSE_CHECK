import uuid
from typing import Literal

from fastapi import APIRouter, Depends
from pydantic import BaseModel

from app.auth import current_user_id
from app.database import get_db
from app.errors import api_error

router = APIRouter(prefix="/api/chat", tags=["chat"])

POLICY_VERSION = "1.0"


class FeedbackIn(BaseModel):
    interaction_id: uuid.UUID
    value: Literal[-1, 1]


class ConsentIn(BaseModel):
    granted: bool


@router.post("/feedback")
def feedback(data: FeedbackIn, user_id: str = Depends(current_user_id), db=Depends(get_db)):
    row = db.execute(
        """UPDATE app.interactions SET feedback = %s
           WHERE id = %s AND user_id = %s
           RETURNING id""",
        (data.value, data.interaction_id, user_id),
    ).fetchone()
    if row is None:
        raise api_error(404, "interaction_not_found", "Interaction introuvable")
    db.commit()
    return {"message": "Merci pour votre retour"}


@router.get("/consent")
def get_consent(user_id: str = Depends(current_user_id), db=Depends(get_db)):
    row = db.execute(
        """SELECT granted FROM app.consents
           WHERE user_id = %s AND purpose = 'chatbot' AND revoked_at IS NULL""",
        (user_id,),
    ).fetchone()
    return {"granted": bool(row and row["granted"]), "policy_version": POLICY_VERSION}


@router.post("/consent")
def set_consent(data: ConsentIn, user_id: str = Depends(current_user_id), db=Depends(get_db)):
    db.execute(
        """INSERT INTO app.consents (user_id, purpose, granted, policy_version, revoked_at)
           VALUES (%s, 'chatbot', %s, %s, CASE WHEN %s THEN NULL ELSE now() END)
           ON CONFLICT (user_id, purpose) DO UPDATE
           SET granted = EXCLUDED.granted,
               policy_version = EXCLUDED.policy_version,
               granted_at = now(),
               revoked_at = EXCLUDED.revoked_at""",
        (user_id, data.granted, POLICY_VERSION, data.granted),
    )
    db.commit()
    return {"granted": data.granted}