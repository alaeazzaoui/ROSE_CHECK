import json
import uuid
from datetime import datetime, timezone
from typing import Literal

import jwt
from fastapi import APIRouter, Depends
from fastapi.responses import RedirectResponse
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, EmailStr, Field

from app.config import API_URL, FRONT_URL
from app.database import get_db
from app.mailer import send_email
from app.security import (
    create_access_token, decrypt, email_hash, encrypt, hash_password,
    hash_token, new_token, pseudo_id, read_access_token, verify_password,
)
from app.errors import api_error

router = APIRouter(prefix="/api/auth", tags=["auth"])
bearer = HTTPBearer(auto_error=False)


def clean_name(value: str | None) -> str | None:
    """Prénom nettoyé : espaces superflus retirés, vide = aucun prénom."""
    value = " ".join((value or "").split())
    return value or None


class RegisterIn(BaseModel):
    email: EmailStr
    first_name: str | None = Field(default=None, max_length=50)
    password: str = Field(min_length=8, max_length=128)
    age_band: Literal["lt45", "45_49", "50_54", "55plus"] | None = None
    language: Literal["fr", "ar", "en"] = "fr"
    reminders_opt_in: bool = False


class EmailIn(BaseModel):
    email: EmailStr


class LoginIn(BaseModel):
    email: EmailStr
    password: str = Field(max_length=128)


class ProfileIn(BaseModel):
    age_band: Literal["lt45", "45_49", "50_54", "55plus"]
    language: Literal["fr", "ar", "en"]
    first_name: str | None = Field(default=None, max_length=50)


class PasswordIn(BaseModel):
    current_password: str = Field(max_length=128)
    new_password: str = Field(min_length=8, max_length=128)


class AvatarIn(BaseModel):
    avatar: str | None = Field(default=None, max_length=300000)


class DeleteIn(BaseModel):
    password: str = Field(max_length=128)


class ResetIn(BaseModel):
    token: str = Field(max_length=200)
    new_password: str = Field(min_length=8, max_length=128)


def send_verification(db, user_id, email: str):
    token = new_token()
    db.execute(
        """INSERT INTO app.auth_tokens (user_id, kind, token_hash, expires_at)
           VALUES (%s, 'email_verify', %s, now() + interval '24 hours')""",
        (user_id, hash_token(token)),
    )
    link = f"{API_URL}/api/auth/verify?token={token}"
    html = (
        "<div style='font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:24px'>"
        "<h2 style='color:#db2777'>RoseCheck</h2>"
        "<p>Bonjour, merci de vous être inscrite sur RoseCheck.</p>"
        "<p>Cliquez sur le bouton pour valider votre adresse e-mail :</p>"
        f"<p><a href='{link}' style='background:#db2777;color:#fff;padding:12px 24px;"
        "border-radius:24px;text-decoration:none;display:inline-block'>Valider mon compte</a></p>"
        "<p style='color:#6b7280;font-size:12px'>Ce lien expire dans 24 heures. "
        "Si vous n'êtes pas à l'origine de cette inscription, ignorez ce message.</p>"
        "</div>"
    )
    sent = send_email(
        email,
        "Validez votre compte RoseCheck",
        f"Validez votre compte RoseCheck : {link}",
        html,
    )
    if not sent:
        print(f"\nVérification pour {email} :\n{link}\n", flush=True)


@router.post("/register", status_code=201)
def register(data: RegisterIn, db=Depends(get_db)):
    user_id = str(uuid.uuid4())
    email = data.email.lower()
    first_name = clean_name(data.first_name)
    row = db.execute(
        """INSERT INTO app.users
             (id, pseudo_id, email_enc, email_hash, first_name_enc, password_hash, age_band, language)
           VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
           ON CONFLICT (email_hash) DO NOTHING
           RETURNING id""",
        (user_id, pseudo_id(user_id), encrypt(email), email_hash(email),
         encrypt(first_name) if first_name else None,
         hash_password(data.password), data.age_band, data.language),
    ).fetchone()
    if row is None:
        raise api_error(409, "email_taken", "Un compte existe déjà avec cet e-mail")
    if data.reminders_opt_in:
        # Rituel calé sur le jour d'inscription (modifiable sur la page Rappels).
        # Pas d'e-mail de rappel ce mois-ci : elle vient juste de s'inscrire.
        db.execute(
            """INSERT INTO app.reminder_prefs (user_id, self_exam_day, email_opt_in, last_self_exam_mail)
               VALUES (%s, LEAST(EXTRACT(DAY FROM CURRENT_DATE)::int, 28), true, CURRENT_DATE)""",
            (user_id,),
        )
    send_verification(db, user_id, email)
    db.commit()
    return {"message": "Compte créé, vérifiez votre e-mail"}


@router.post("/resend")
def resend(data: EmailIn, db=Depends(get_db)):
    user = db.execute(
        "SELECT id FROM app.users WHERE email_hash = %s AND email_verified_at IS NULL",
        (email_hash(data.email),),
    ).fetchone()
    if user:
        send_verification(db, user["id"], data.email.lower())
        db.commit()
    return {"message": "Si le compte existe, un e-mail a été envoyé"}


@router.get("/verify")
def verify(token: str, db=Depends(get_db)):
    row = db.execute(
        """UPDATE app.auth_tokens SET used_at = now()
           WHERE token_hash = %s AND kind = 'email_verify'
             AND used_at IS NULL AND expires_at > now()
           RETURNING user_id""",
        (hash_token(token),),
    ).fetchone()
    if row is None:
        # Ce lien s'ouvre dans le navigateur : on renvoie vers l'app plutôt qu'afficher du JSON.
        # Lien déjà utilisé (double clic, messagerie qui ouvre les liens) et compte vérifié : tout va bien.
        already = db.execute(
            """SELECT 1 FROM app.auth_tokens t JOIN app.users u ON u.id = t.user_id
               WHERE t.token_hash = %s AND t.kind = 'email_verify' AND u.email_verified_at IS NOT NULL""",
            (hash_token(token),),
        ).fetchone()
        return RedirectResponse(f"{FRONT_URL}/login?{'verified' if already else 'verify_error'}=1")
    db.execute("UPDATE app.users SET email_verified_at = now() WHERE id = %s", (row["user_id"],))
    db.commit()
    return RedirectResponse(f"{FRONT_URL}/login?verified=1")


@router.post("/login")
def login(data: LoginIn, db=Depends(get_db)):
    user = db.execute(
        "SELECT id, password_hash, email_verified_at FROM app.users WHERE email_hash = %s",
        (email_hash(data.email),),
    ).fetchone()
    if user is None or not verify_password(user["password_hash"], data.password):
        raise api_error(401, "wrong_credentials", "E-mail ou mot de passe incorrect")
    if user["email_verified_at"] is None:
        raise api_error(403, "email_not_verified", "E-mail non vérifié")
    db.execute("UPDATE app.users SET last_login_at = now() WHERE id = %s", (user["id"],))
    db.commit()
    return {"access_token": create_access_token(str(user["id"])), "token_type": "bearer"}


@router.post("/forgot")
def forgot_password(data: EmailIn, db=Depends(get_db)):
    email = data.email.lower()
    user = db.execute(
        "SELECT id FROM app.users WHERE email_hash = %s", (email_hash(email),)
    ).fetchone()
    if user:
        # Un seul lien actif à la fois : les anciens deviennent inutilisables.
        db.execute(
            """UPDATE app.auth_tokens SET used_at = now()
               WHERE user_id = %s AND kind = 'password_reset' AND used_at IS NULL""",
            (user["id"],),
        )
        token = new_token()
        db.execute(
            """INSERT INTO app.auth_tokens (user_id, kind, token_hash, expires_at)
               VALUES (%s, 'password_reset', %s, now() + interval '1 hour')""",
            (user["id"], hash_token(token)),
        )
        link = f"{FRONT_URL}/mot-de-passe-oublie?token={token}"
        html = (
            "<div style='font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:24px'>"
            "<h2 style='color:#db2777'>RoseCheck</h2>"
            "<p>Bonjour, vous avez demandé à réinitialiser votre mot de passe.</p>"
            "<p>Cliquez sur le bouton pour choisir un nouveau mot de passe :</p>"
            f"<p><a href='{link}' style='background:#db2777;color:#fff;padding:12px 24px;"
            "border-radius:24px;text-decoration:none;display:inline-block'>Nouveau mot de passe</a></p>"
            "<p style='color:#6b7280;font-size:12px'>Ce lien expire dans 1 heure. "
            "Si vous n'êtes pas à l'origine de cette demande, ignorez ce message : "
            "votre mot de passe reste inchangé.</p>"
            "</div>"
        )
        sent = send_email(
            email,
            "Réinitialisez votre mot de passe RoseCheck",
            f"Réinitialisez votre mot de passe RoseCheck : {link}",
            html,
        )
        if not sent:
            print(f"\nRéinitialisation pour {email} :\n{link}\n", flush=True)
        db.commit()
    # Même réponse que le compte existe ou non, pour ne pas révéler les e-mails inscrits.
    return {"message": "Si un compte existe avec cet e-mail, un lien a été envoyé"}


@router.post("/reset")
def reset_password(data: ResetIn, db=Depends(get_db)):
    row = db.execute(
        """UPDATE app.auth_tokens SET used_at = now()
           WHERE token_hash = %s AND kind = 'password_reset'
             AND used_at IS NULL AND expires_at > now()
           RETURNING user_id""",
        (hash_token(data.token),),
    ).fetchone()
    if row is None:
        raise api_error(400, "invalid_link", "Lien invalide ou expiré")
    # Le lien est arrivé dans sa boîte mail : l'adresse est donc vérifiée.
    db.execute(
        """UPDATE app.users
           SET password_hash = %s, email_verified_at = coalesce(email_verified_at, now())
           WHERE id = %s""",
        (hash_password(data.new_password), row["user_id"]),
    )
    db.commit()
    return {"message": "Mot de passe modifié, vous pouvez vous connecter"}


def current_user_id(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer), db=Depends(get_db)
) -> str:
    if credentials is None:
        raise api_error(401, "login_required", "Connexion requise")
    try:
        user_id = read_access_token(credentials.credentials)
    except jwt.InvalidTokenError:
        raise api_error(401, "session_expired", "Session invalide ou expirée")
    # Un jeton reste valide jusqu'à son expiration même si le compte a été supprimé entre-temps
    # (par exemple depuis un autre appareil) : on vérifie donc que le compte existe encore.
    if db.execute("SELECT 1 FROM app.users WHERE id = %s", (user_id,)).fetchone() is None:
        raise api_error(401, "session_expired", "Session invalide ou expirée")
    return user_id


def optional_user_id(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer), db=Depends(get_db)
) -> str | None:
    """Comme current_user_id, mais renvoie None au lieu d'une erreur (routes ouvertes sans compte)."""
    if credentials is None:
        return None
    try:
        user_id = read_access_token(credentials.credentials)
    except jwt.InvalidTokenError:
        return None
    if db.execute("SELECT 1 FROM app.users WHERE id = %s", (user_id,)).fetchone() is None:
        return None
    return user_id


@router.get("/me")
def me(user_id: str = Depends(current_user_id), db=Depends(get_db)):
    user = db.execute(
        "SELECT email_enc, first_name_enc, language, age_band, avatar FROM app.users WHERE id = %s",
        (user_id,),
    ).fetchone()
    if user is None:
        raise api_error(404, "account_not_found", "Compte introuvable")
    return {
        "email": decrypt(bytes(user["email_enc"])),
        "first_name": decrypt(bytes(user["first_name_enc"])) if user["first_name_enc"] else None,
        "language": user["language"],
        "age_band": user["age_band"],
        "avatar": user["avatar"],
        "is_admin": _is_admin(db, user_id),
    }


def _is_admin(db, user_id: str) -> bool:
    from app.admin import is_admin  # import ici : app.admin importe déjà app.auth

    return is_admin(db, user_id)


@router.post("/me")
def update_me(data: ProfileIn, user_id: str = Depends(current_user_id), db=Depends(get_db)):
    first_name = clean_name(data.first_name)
    db.execute(
        "UPDATE app.users SET age_band = %s, language = %s, first_name_enc = %s WHERE id = %s",
        (data.age_band, data.language, encrypt(first_name) if first_name else None, user_id),
    )
    db.commit()
    return {"message": "Profil mis à jour"}


@router.post("/password")
def change_password(data: PasswordIn, user_id: str = Depends(current_user_id), db=Depends(get_db)):
    user = db.execute(
        "SELECT password_hash FROM app.users WHERE id = %s", (user_id,)
    ).fetchone()
    if user is None or not verify_password(user["password_hash"], data.current_password):
        raise api_error(400, "wrong_current_password", "Mot de passe actuel incorrect")
    db.execute(
        "UPDATE app.users SET password_hash = %s WHERE id = %s",
        (hash_password(data.new_password), user_id),
    )
    db.commit()
    return {"message": "Mot de passe modifié"}


@router.get("/export")
def export_data(user_id: str = Depends(current_user_id), db=Depends(get_db)):
    """Toutes les données de la personne, déchiffrées. Volontairement exclus : mot de passe, jetons, sessions."""
    user = db.execute(
        """SELECT email_enc, first_name_enc, language, age_band, avatar, email_verified_at, last_login_at, created_at
           FROM app.users WHERE id = %s""",
        (user_id,),
    ).fetchone()
    if user is None:
        raise api_error(404, "account_not_found", "Compte introuvable")
    consents = db.execute(
        """SELECT purpose, granted, policy_version, granted_at, revoked_at
           FROM app.consents WHERE user_id = %s ORDER BY granted_at""",
        (user_id,),
    ).fetchall()
    exams = db.execute(
        """SELECT exam_date, has_change, details_enc, created_at
           FROM app.self_exams WHERE user_id = %s ORDER BY exam_date, created_at""",
        (user_id,),
    ).fetchall()
    prefs = db.execute(
        """SELECT self_exam_day, email_opt_in, last_self_exam_mail, updated_at
           FROM app.reminder_prefs WHERE user_id = %s""",
        (user_id,),
    ).fetchone()
    appointments = db.execute(
        """SELECT kind, due_date, note_enc, done_at, notified_at, created_at
           FROM app.appointments WHERE user_id = %s ORDER BY due_date, created_at""",
        (user_id,),
    ).fetchall()
    notes = db.execute(
        """SELECT note_date, body_enc, created_at, updated_at
           FROM app.journal_notes WHERE user_id = %s ORDER BY note_date, created_at""",
        (user_id,),
    ).fetchall()
    reports = db.execute(
        """SELECT category, description_enc, page, status, created_at, resolved_at
           FROM app.problem_reports WHERE user_id = %s ORDER BY created_at""",
        (user_id,),
    ).fetchall()
    interactions = db.execute(
        """SELECT created_at, theme, language, alert_detected, feedback
           FROM app.interactions WHERE user_id = %s ORDER BY created_at""",
        (user_id,),
    ).fetchall()

    db.execute(
        "INSERT INTO app.audit_log (actor_id, action, entity) VALUES (%s, 'data_export', 'user')",
        (user_id,),
    )
    db.commit()

    return {
        "exported_at": datetime.now(timezone.utc),
        "account": {
            "email": decrypt(bytes(user["email_enc"])),
            "first_name": decrypt(bytes(user["first_name_enc"])) if user["first_name_enc"] else None,
            "language": user["language"],
            "age_band": user["age_band"],
            "avatar": user["avatar"],
            "email_verified_at": user["email_verified_at"],
            "last_login_at": user["last_login_at"],
            "created_at": user["created_at"],
        },
        "consents": [dict(c) for c in consents],
        "self_exams": [
            {
                "exam_date": e["exam_date"],
                "has_change": e["has_change"],
                "signs": json.loads(decrypt(bytes(e["details_enc"]))) if e["details_enc"] else [],
                "created_at": e["created_at"],
            }
            for e in exams
        ],
        "reminder_prefs": dict(prefs) if prefs else None,
        "appointments": [
            {
                "kind": a["kind"],
                "due_date": a["due_date"],
                "note": decrypt(bytes(a["note_enc"])) if a["note_enc"] else None,
                "done_at": a["done_at"],
                "notified_at": a["notified_at"],
                "created_at": a["created_at"],
            }
            for a in appointments
        ],
        "problem_reports": [
            {
                "category": r["category"],
                "description": decrypt(bytes(r["description_enc"])),
                "page": r["page"],
                "status": r["status"],
                "created_at": r["created_at"],
                "resolved_at": r["resolved_at"],
            }
            for r in reports
        ],
        "journal_notes": [
            {
                "note_date": n["note_date"],
                "text": decrypt(bytes(n["body_enc"])),
                "created_at": n["created_at"],
                "updated_at": n["updated_at"],
            }
            for n in notes
        ],
        # Le contenu des messages n'est jamais enregistré : seules ces statistiques existent.
        "assistant_interactions": [dict(i) for i in interactions],
    }


@router.post("/delete")
def delete_account(data: DeleteIn, user_id: str = Depends(current_user_id), db=Depends(get_db)):
    user = db.execute(
        "SELECT password_hash FROM app.users WHERE id = %s", (user_id,)
    ).fetchone()
    if user is None or not verify_password(user["password_hash"], data.password):
        raise api_error(400, "wrong_password", "Mot de passe incorrect")
    # ON DELETE CASCADE efface tout le reste : examens, rappels, rendez-vous, consentements,
    # jetons, sessions et échanges avec l'assistant.
    db.execute("DELETE FROM app.users WHERE id = %s", (user_id,))
    # Trace sans aucune donnée permettant de retrouver la personne.
    db.execute("INSERT INTO app.audit_log (action, entity) VALUES ('account_deleted', 'user')")
    db.commit()
    return {"message": "Compte supprimé"}


@router.post("/avatar")
def update_avatar(data: AvatarIn, user_id: str = Depends(current_user_id), db=Depends(get_db)):
    if data.avatar is not None and not data.avatar.startswith("data:image/jpeg;base64,"):
        raise api_error(400, "invalid_image", "Format d'image invalide")
    db.execute("UPDATE app.users SET avatar = %s WHERE id = %s", (data.avatar, user_id))
    db.commit()
    return {"message": "Photo mise à jour"}