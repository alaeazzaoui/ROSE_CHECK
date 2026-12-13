"""Envoie les rappels par e-mail. À lancer une fois par jour (Planificateur de tâches Windows ou cron).

Seules les personnes qui ont activé les e-mails sur la page Rappels et vérifié leur adresse reçoivent
quelque chose. Les messages restent volontairement discrets : aucun détail médical, aucune note.
Le script peut être relancé sans risque : chaque rappel n'est envoyé qu'une fois.

Usage : python send_reminders.py [--dry-run]
"""
import sys
from datetime import date

import psycopg
from psycopg.rows import dict_row

from app.config import FRONT_URL
from app.database import DATABASE_URL
from app.mailer import send_email
from app.security import decrypt

APPOINTMENT_NOTICE_DAYS = 3

TEXTS = {
    "fr": {
        "subject": "Votre rappel RoseCheck",
        "self_exam": "C'est le moment de votre petit contrôle du mois. Prenez quelques minutes pour vous.",
        "appointment": "Vous avez un rendez-vous prévu le {date}.",
        "button": "Ouvrir mes rappels",
        "footer": "Vous recevez ce message car vous avez activé les rappels par e-mail. "
                  "Vous pouvez les désactiver à tout moment sur la page Rappels.",
    },
    "en": {
        "subject": "Your RoseCheck reminder",
        "self_exam": "It's time for your monthly check. Take a few minutes for yourself.",
        "appointment": "You have an appointment planned on {date}.",
        "button": "Open my reminders",
        "footer": "You are receiving this message because you turned on email reminders. "
                  "You can turn them off at any time on the Reminders page.",
    },
    "ar": {
        "subject": "تذكير من RoseCheck",
        "self_exam": "حان وقت فحصك الشهري. خصصي بضع دقائق لنفسك.",
        "appointment": "لديك موعد مقرر بتاريخ {date}.",
        "button": "فتح تذكيراتي",
        "footer": "تصلك هذه الرسالة لأنك فعّلت التذكيرات عبر البريد الإلكتروني. "
                  "يمكنك إيقافها في أي وقت من صفحة التذكيرات.",
    },
}


def send(email: str, language: str, line: str, dry_run: bool) -> None:
    tx = TEXTS.get(language, TEXTS["fr"])
    link = f"{FRONT_URL}/rappels"
    direction = "rtl" if language == "ar" else "ltr"
    html = (
        f"<div dir='{direction}' style='font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:24px'>"
        "<h2 style='color:#db2777'>RoseCheck</h2>"
        f"<p>{line}</p>"
        f"<p><a href='{link}' style='background:#db2777;color:#fff;padding:12px 24px;"
        f"border-radius:24px;text-decoration:none;display:inline-block'>{tx['button']}</a></p>"
        f"<p style='color:#6b7280;font-size:12px'>{tx['footer']}</p>"
        "</div>"
    )
    if dry_run:
        print(f"[test] {email} : {line}")
        return
    if not send_email(email, tx["subject"], f"{line}\n{link}", html):
        print(f"E-mail non envoyé (SMTP non configuré ?) pour {email} : {line}", flush=True)


def main(dry_run: bool) -> None:
    today = date.today()
    sent = 0
    with psycopg.connect(DATABASE_URL, row_factory=dict_row) as db:
        # Rituel du mois : le jour choisi est passé, rien d'enregistré ce mois-ci, pas encore relancée.
        rows = db.execute(
            """SELECT u.id, u.email_enc, u.language
               FROM app.reminder_prefs p JOIN app.users u ON u.id = p.user_id
               WHERE p.email_opt_in AND u.email_verified_at IS NOT NULL
                 AND p.self_exam_day IS NOT NULL AND p.self_exam_day <= %s
                 AND (p.last_self_exam_mail IS NULL
                      OR date_trunc('month', p.last_self_exam_mail) < date_trunc('month', %s::date))
                 AND NOT EXISTS (
                   SELECT 1 FROM app.self_exams e
                   WHERE e.user_id = u.id
                     AND date_trunc('month', e.exam_date) = date_trunc('month', %s::date))""",
            (today.day, today, today),
        ).fetchall()
        for r in rows:
            tx = TEXTS.get(r["language"], TEXTS["fr"])
            send(decrypt(bytes(r["email_enc"])), r["language"], tx["self_exam"], dry_run)
            if not dry_run:
                db.execute(
                    "UPDATE app.reminder_prefs SET last_self_exam_mail = %s WHERE user_id = %s",
                    (today, r["id"]),
                )
            sent += 1

        # Rendez-vous : dans les prochains jours, pas encore fait, pas encore annoncé.
        rows = db.execute(
            """SELECT a.id, a.due_date, u.email_enc, u.language
               FROM app.appointments a
               JOIN app.reminder_prefs p ON p.user_id = a.user_id
               JOIN app.users u ON u.id = a.user_id
               WHERE p.email_opt_in AND u.email_verified_at IS NOT NULL
                 AND a.done_at IS NULL AND a.notified_at IS NULL
                 AND a.due_date BETWEEN %s::date AND %s::date + %s::int""",
            (today, today, APPOINTMENT_NOTICE_DAYS),
        ).fetchall()
        for r in rows:
            tx = TEXTS.get(r["language"], TEXTS["fr"])
            line = tx["appointment"].format(date=r["due_date"].strftime("%d/%m/%Y"))
            send(decrypt(bytes(r["email_enc"])), r["language"], line, dry_run)
            if not dry_run:
                db.execute("UPDATE app.appointments SET notified_at = now() WHERE id = %s", (r["id"],))
            sent += 1

        if not dry_run:
            db.commit()
    print(f"{sent} rappel(s) {'à envoyer' if dry_run else 'traité(s)'} le {today:%d/%m/%Y}.")


if __name__ == "__main__":
    main("--dry-run" in sys.argv)
