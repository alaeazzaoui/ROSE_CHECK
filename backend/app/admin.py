"""Espace administratrice : liste des comptes inscrits, visible seulement par ADMIN_EMAILS.

Seules les informations du compte sont renvoyées, jamais de données de santé.
"""
from fastapi import APIRouter, Depends

from app.auth import current_user_id
from app.config import ADMIN_EMAILS
from app.database import get_db
from app.errors import api_error
from app.security import decrypt, email_hash

router = APIRouter(prefix="/api/admin", tags=["admin"])


def is_admin(db, user_id: str) -> bool:
    if not ADMIN_EMAILS:
        return False
    row = db.execute("SELECT email_hash FROM app.users WHERE id = %s", (user_id,)).fetchone()
    return row is not None and bytes(row["email_hash"]) in {email_hash(e) for e in ADMIN_EMAILS}


def admin_user_id(user_id: str = Depends(current_user_id), db=Depends(get_db)) -> str:
    if not is_admin(db, user_id):
        raise api_error(403, "forbidden", "Accès réservé")
    return user_id


@router.get("/users")
def list_users(_: str = Depends(admin_user_id), db=Depends(get_db)):
    rows = db.execute(
        """SELECT email_enc, first_name_enc, language, age_band, email_verified_at, last_login_at, created_at
           FROM app.users ORDER BY created_at DESC"""
    ).fetchall()
    users = [
        {
            "email": decrypt(bytes(r["email_enc"])),
            "first_name": decrypt(bytes(r["first_name_enc"])) if r["first_name_enc"] else None,
            "language": r["language"],
            "age_band": r["age_band"],
            "verified": r["email_verified_at"] is not None,
            "last_login_at": r["last_login_at"],
            "created_at": r["created_at"],
        }
        for r in rows
    ]
    return {"total": len(users), "verified": sum(u["verified"] for u in users), "users": users}
