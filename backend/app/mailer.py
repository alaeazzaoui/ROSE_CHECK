"""Envoi des e-mails (validation, mot de passe oublié, rappels).

Deux moyens, au choix par variables d'environnement :
- BREVO_API_KEY : API HTTP de Brevo (port 443). À utiliser en production : les hébergeurs gratuits
  (dont Hugging Face Spaces) bloquent les ports SMTP sortants.
- SMTP_HOST / SMTP_USER / SMTP_PASSWORD : serveur SMTP classique (pratique en local).
Sans aucun des deux, rien n'est envoyé : l'appelant affiche alors le lien dans le terminal."""
import json
import os
import smtplib
import urllib.error
import urllib.request
from email.message import EmailMessage
from email.utils import parseaddr
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parent.parent / ".env")

BREVO_URL = "https://api.brevo.com/v3/smtp/email"


def send_email(to: str, subject: str, text: str, html: str | None = None) -> bool:
    if os.getenv("BREVO_API_KEY"):
        return _send_brevo(to, subject, text, html)
    return _send_smtp(to, subject, text, html)


def _send_brevo(to: str, subject: str, text: str, html: str | None) -> bool:
    # SMTP_FROM : « RoseCheck <adresse@exemple.com> » ou une adresse seule ; elle doit être validée dans Brevo.
    name, address = parseaddr(os.getenv("SMTP_FROM", ""))
    if not address:
        print("Échec d'envoi de l'e-mail : SMTP_FROM (expéditeur) manquant", flush=True)
        return False
    payload = {
        "sender": {"name": name or "RoseCheck", "email": address},
        "to": [{"email": to}],
        "subject": subject,
        "textContent": text,
    }
    if html:
        payload["htmlContent"] = html
    req = urllib.request.Request(
        BREVO_URL,
        json.dumps(payload).encode(),
        {"api-key": os.environ["BREVO_API_KEY"], "Content-Type": "application/json", "Accept": "application/json"},
    )
    try:
        with urllib.request.urlopen(req, timeout=15):
            return True
    except urllib.error.HTTPError as e:
        print(f"Échec d'envoi de l'e-mail (Brevo {e.code}) : {e.read()[:300]!r}", flush=True)
    except Exception as e:
        print(f"Échec d'envoi de l'e-mail (Brevo) : {e}", flush=True)
    return False


def _send_smtp(to: str, subject: str, text: str, html: str | None) -> bool:
    host = os.getenv("SMTP_HOST")
    user = os.getenv("SMTP_USER")
    password = os.getenv("SMTP_PASSWORD")
    if not (host and user and password):
        return False

    msg = EmailMessage()
    msg["From"] = os.getenv("SMTP_FROM", user)
    msg["To"] = to
    msg["Subject"] = subject
    msg.set_content(text)
    if html:
        msg.add_alternative(html, subtype="html")

    try:
        with smtplib.SMTP(host, int(os.getenv("SMTP_PORT", "587")), timeout=15) as smtp:
            smtp.starttls()
            smtp.login(user, password)
            smtp.send_message(msg)
        return True
    except Exception as e:
        print(f"Échec d'envoi de l'e-mail : {e}", flush=True)
        return False
