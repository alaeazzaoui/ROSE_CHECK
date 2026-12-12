import json
import uuid
from datetime import date

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field, field_validator

from app.auth import current_user_id
from app.database import get_db
from app.errors import api_error
from app.security import decrypt, encrypt

router = APIRouter(prefix="/api/journal", tags=["journal"])


class NoteIn(BaseModel):
    note_date: date
    text: str = Field(min_length=1, max_length=2000)

    @field_validator("text")
    @classmethod
    def not_blank(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("note vide")
        return v


def note_out(r) -> dict:
    return {
        "type": "note",
        "id": r["id"],
        "date": r["note_date"],
        "text": decrypt(bytes(r["body_enc"])),
        "created_at": r["created_at"],
    }


@router.get("")
def timeline(user_id: str = Depends(current_user_id), db=Depends(get_db)):
    """Auto-examens, rendez-vous et notes, du plus récent au plus ancien."""
    entries = []
    for r in db.execute(
        "SELECT id, exam_date, has_change, details_enc, created_at FROM app.self_exams WHERE user_id = %s",
        (user_id,),
    ).fetchall():
        entries.append({
            "type": "exam",
            "id": r["id"],
            "date": r["exam_date"],
            "has_change": r["has_change"],
            "signs": json.loads(decrypt(bytes(r["details_enc"]))) if r["details_enc"] else [],
            "created_at": r["created_at"],
        })
    for r in db.execute(
        """SELECT id, kind, due_date, note_enc, done_at, created_at
           FROM app.appointments WHERE user_id = %s""",
        (user_id,),
    ).fetchall():
        entries.append({
            "type": "appointment",
            "id": r["id"],
            "date": r["due_date"],
            "kind": r["kind"],
            "done": r["done_at"] is not None,
            "note": decrypt(bytes(r["note_enc"])) if r["note_enc"] else None,
            "created_at": r["created_at"],
        })
    for r in db.execute(
        "SELECT id, note_date, body_enc, created_at FROM app.journal_notes WHERE user_id = %s",
        (user_id,),
    ).fetchall():
        entries.append(note_out(r))
    entries.sort(key=lambda e: (e["date"], e["created_at"]), reverse=True)
    return {"entries": entries}


@router.post("/notes", status_code=201)
def create_note(data: NoteIn, user_id: str = Depends(current_user_id), db=Depends(get_db)):
    row = db.execute(
        """INSERT INTO app.journal_notes (user_id, note_date, body_enc) VALUES (%s, %s, %s)
           RETURNING id, note_date, body_enc, created_at""",
        (user_id, data.note_date, encrypt(data.text)),
    ).fetchone()
    db.commit()
    return note_out(row)


@router.post("/notes/{note_id}/update")
def update_note(note_id: uuid.UUID, data: NoteIn,
                user_id: str = Depends(current_user_id), db=Depends(get_db)):
    row = db.execute(
        """UPDATE app.journal_notes SET note_date = %s, body_enc = %s
           WHERE id = %s AND user_id = %s
           RETURNING id, note_date, body_enc, created_at""",
        (data.note_date, encrypt(data.text), note_id, user_id),
    ).fetchone()
    if row is None:
        raise api_error(404, "note_not_found", "Note introuvable")
    db.commit()
    return note_out(row)


@router.post("/notes/{note_id}/delete")
def delete_note(note_id: uuid.UUID, user_id: str = Depends(current_user_id), db=Depends(get_db)):
    row = db.execute(
        "DELETE FROM app.journal_notes WHERE id = %s AND user_id = %s RETURNING id",
        (note_id, user_id),
    ).fetchone()
    if row is None:
        raise api_error(404, "note_not_found", "Note introuvable")
    db.commit()
    return {"message": "Note supprimée"}
