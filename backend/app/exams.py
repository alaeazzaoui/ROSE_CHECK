import json
from typing import Literal

from fastapi import APIRouter, Depends
from pydantic import BaseModel

from app.auth import current_user_id
from app.database import get_db
from app.security import decrypt, encrypt

router = APIRouter(prefix="/api/exams", tags=["exams"])


class ExamIn(BaseModel):
    signs: list[Literal["lump", "skin", "discharge", "shape"]]
    consent: Literal[True]


@router.post("", status_code=201)
def create_exam(data: ExamIn, user_id: str = Depends(current_user_id), db=Depends(get_db)):
    db.execute(
        """INSERT INTO app.consents (user_id, purpose, granted, policy_version)
           VALUES (%s, 'health_data', true, '1.0')
           ON CONFLICT (user_id, purpose)
           DO UPDATE SET granted = true, granted_at = now(), revoked_at = NULL""",
        (user_id,),
    )
    row = db.execute(
        """INSERT INTO app.self_exams (user_id, exam_date, has_change, details_enc)
           VALUES (%s, CURRENT_DATE, %s, %s)
           RETURNING id, exam_date, has_change""",
        (user_id, bool(data.signs), encrypt(json.dumps(data.signs))),
    ).fetchone()
    db.commit()
    return row


@router.get("")
def list_exams(user_id: str = Depends(current_user_id), db=Depends(get_db)):
    rows = db.execute(
        """SELECT id, exam_date, has_change, details_enc
           FROM app.self_exams
           WHERE user_id = %s
           ORDER BY exam_date DESC, created_at DESC""",
        (user_id,),
    ).fetchall()
    return [
        {
            "id": r["id"],
            "exam_date": r["exam_date"],
            "has_change": r["has_change"],
            "signs": json.loads(decrypt(bytes(r["details_enc"]))) if r["details_enc"] else [],
        }
        for r in rows
    ]