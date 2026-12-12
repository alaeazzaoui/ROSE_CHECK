import uuid
from datetime import date
from typing import Literal

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from app.auth import current_user_id
from app.database import get_db
from app.security import decrypt, encrypt
from app.errors import api_error

router = APIRouter(prefix="/api/reminders", tags=["reminders"])

Kind = Literal["mammography", "ultrasound", "consultation", "other"]


class PrefsIn(BaseModel):
    self_exam_day: int | None = Field(default=None, ge=1, le=28)
    email_opt_in: bool = False


class AppointmentIn(BaseModel):
    kind: Kind
    due_date: date
    note: str | None = Field(default=None, max_length=200)
    done: bool = False


class DoneIn(BaseModel):
    done: bool


def add_month(d: date) -> date:
    return date(d.year + d.month // 12, d.month % 12 + 1, d.day)


def self_exam_status(day: int | None, done_this_month: bool, today: date) -> tuple[str, date | None]:
    """Où en est le rituel du mois : off, done, upcoming, today ou late, et sa prochaine date."""
    if day is None:
        return "off", None
    this_month = today.replace(day=day)
    if done_this_month:
        return "done", add_month(this_month)
    if today < this_month:
        return "upcoming", this_month
    if today == this_month:
        return "today", this_month
    return "late", this_month


def get_prefs(db, user_id) -> dict:
    row = db.execute(
        "SELECT self_exam_day, email_opt_in FROM app.reminder_prefs WHERE user_id = %s", (user_id,)
    ).fetchone()
    return dict(row) if row else {"self_exam_day": None, "email_opt_in": False}


def appointment_out(r) -> dict:
    return {
        "id": r["id"],
        "kind": r["kind"],
        "due_date": r["due_date"],
        "note": decrypt(bytes(r["note_enc"])) if r["note_enc"] else None,
        "done": r["done_at"] is not None,
    }


@router.get("")
def overview(user_id: str = Depends(current_user_id), db=Depends(get_db)):
    today = date.today()
    prefs = get_prefs(db, user_id)
    exams = db.execute(
        """SELECT max(exam_date) AS last_date,
                  count(*) FILTER (WHERE date_trunc('month', exam_date) = date_trunc('month', CURRENT_DATE)) AS this_month,
                  count(*) FILTER (WHERE date_trunc('year', exam_date) = date_trunc('year', CURRENT_DATE)) AS this_year
           FROM app.self_exams WHERE user_id = %s""",
        (user_id,),
    ).fetchone()
    status, next_date = self_exam_status(prefs["self_exam_day"], exams["this_month"] > 0, today)
    rows = db.execute(
        """SELECT id, kind, due_date, note_enc, done_at FROM app.appointments
           WHERE user_id = %s ORDER BY due_date, created_at""",
        (user_id,),
    ).fetchall()
    return {
        "prefs": prefs,
        "self_exam": {
            "status": status,
            "next_date": next_date,
            "last_date": exams["last_date"],
            "count_this_year": exams["this_year"],
        },
        "appointments": [appointment_out(r) for r in rows],
    }


@router.post("/prefs")
def save_prefs(data: PrefsIn, user_id: str = Depends(current_user_id), db=Depends(get_db)):
    db.execute(
        """INSERT INTO app.reminder_prefs (user_id, self_exam_day, email_opt_in)
           VALUES (%s, %s, %s)
           ON CONFLICT (user_id)
           DO UPDATE SET self_exam_day = EXCLUDED.self_exam_day, email_opt_in = EXCLUDED.email_opt_in""",
        (user_id, data.self_exam_day, data.email_opt_in),
    )
    db.commit()
    return {"message": "Rappels enregistrés"}


@router.post("/appointments", status_code=201)
def create_appointment(data: AppointmentIn, user_id: str = Depends(current_user_id), db=Depends(get_db)):
    note = (data.note or "").strip()
    row = db.execute(
        """INSERT INTO app.appointments (user_id, kind, due_date, note_enc, done_at)
           VALUES (%s, %s, %s, %s, CASE WHEN %s THEN now() END)
           RETURNING id, kind, due_date, note_enc, done_at""",
        (user_id, data.kind, data.due_date, encrypt(note) if note else None, data.done),
    ).fetchone()
    db.commit()
    return appointment_out(row)


@router.post("/appointments/{appointment_id}/done")
def set_done(appointment_id: uuid.UUID, data: DoneIn,
             user_id: str = Depends(current_user_id), db=Depends(get_db)):
    row = db.execute(
        """UPDATE app.appointments SET done_at = CASE WHEN %s THEN now() END
           WHERE id = %s AND user_id = %s
           RETURNING id, kind, due_date, note_enc, done_at""",
        (data.done, appointment_id, user_id),
    ).fetchone()
    if row is None:
        raise api_error(404, "appointment_not_found", "Rendez-vous introuvable")
    db.commit()
    return appointment_out(row)


@router.post("/appointments/{appointment_id}/delete")
def delete_appointment(appointment_id: uuid.UUID,
                       user_id: str = Depends(current_user_id), db=Depends(get_db)):
    row = db.execute(
        "DELETE FROM app.appointments WHERE id = %s AND user_id = %s RETURNING id",
        (appointment_id, user_id),
    ).fetchone()
    if row is None:
        raise api_error(404, "appointment_not_found", "Rendez-vous introuvable")
    db.commit()
    return {"message": "Rendez-vous supprimé"}
