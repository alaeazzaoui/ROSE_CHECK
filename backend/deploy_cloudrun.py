"""Déploie l'API sur Google Cloud Run (image construite par Cloud Build à partir du Dockerfile).

    python deploy_cloudrun.py --project <id-du-projet-google-cloud>

Les valeurs de production sont lues dans backend/.env.production (jamais versionné) :
NEON_DATABASE_URL, JWT_SECRET, HMAC_SECRET, ENC_KEY, BREVO_API_KEY, SMTP_FROM,
et facultativement FRONT_URL, MAIL_RELAY_URL / MAIL_RELAY_SECRET.
La clé Gemini et les modèles viennent de backend/.env si absents de .env.production.

Les variables sont passées par un fichier temporaire, supprimé juste après ; aucune valeur n'est affichée.
Le fichier .gcloudignore empêche l'envoi des fichiers .env vers Google."""
import argparse
import json
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

from dotenv import dotenv_values

ROOT = Path(__file__).resolve().parent
SERVICE = "rosecheck-api"


def gcloud() -> str:
    found = shutil.which("gcloud") or shutil.which("gcloud.cmd")
    if found:
        return found
    local = Path(os.environ.get("LOCALAPPDATA", "")) / "Google/Cloud SDK/google-cloud-sdk/bin/gcloud.cmd"
    if local.exists():
        return str(local)
    sys.exit("gcloud introuvable : installez Google Cloud CLI.")


def run(args: list[str], capture: bool = False) -> str:
    result = subprocess.run([gcloud(), *args], cwd=ROOT, text=True, encoding="utf-8",
                            capture_output=capture)
    if result.returncode != 0:
        if capture:
            print(result.stderr[-1500:])
        sys.exit(f"Échec : gcloud {args[0]} {args[1] if len(args) > 1 else ''}")
    return (result.stdout or "").strip()


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--project", required=True, help="identifiant du projet Google Cloud")
    parser.add_argument("--region", default="us-east4", help="us-east4 (Virginie) : à côté de la base Neon")
    args = parser.parse_args()

    if not (ROOT / ".gcloudignore").exists():
        sys.exit(".gcloudignore manquant : les fichiers .env seraient envoyés. Abandon.")

    prod = dotenv_values(ROOT / ".env.production")
    local = dotenv_values(ROOT / ".env")

    def value(key: str, *, fallback_local: bool = False, default: str = "") -> str:
        v = (prod.get(key) or "").strip()
        if not v and fallback_local:
            v = (local.get(key) or "").strip()
        return v or default

    env = {
        "DATABASE_URL": value("NEON_DATABASE_URL"),
        "JWT_SECRET": value("JWT_SECRET"),
        "HMAC_SECRET": value("HMAC_SECRET"),
        "ENC_KEY": value("ENC_KEY"),
        "GEMINI_API_KEY": value("GEMINI_API_KEY", fallback_local=True),
        "LLM_PROVIDER": value("LLM_PROVIDER", fallback_local=True, default="gemini"),
        "LLM_MODEL": value("LLM_MODEL", fallback_local=True, default="gemini-3.5-flash-lite"),
        "LLM_FALLBACK_MODEL": value("LLM_FALLBACK_MODEL", fallback_local=True, default="gemini-2.5-flash"),
        "BREVO_API_KEY": value("BREVO_API_KEY"),
        "SMTP_FROM": value("SMTP_FROM"),
    }
    missing = [k for k, v in env.items() if not v]
    if missing:
        sys.exit(f"Valeurs manquantes dans .env.production : {', '.join(missing)}")
    for key in ("FRONT_URL", "CORS_ORIGINS", "API_URL", "MAIL_RELAY_URL", "MAIL_RELAY_SECRET", "REPORTS_EMAIL"):
        if value(key):
            env[key] = value(key)

    common = ["--project", args.project, "--region", args.region, "--quiet"]
    print("1. Activation des services Google (Cloud Run, Cloud Build, Artifact Registry)…")
    run(["services", "enable", "run.googleapis.com", "cloudbuild.googleapis.com",
         "artifactregistry.googleapis.com", "--project", args.project, "--quiet"])

    print("2. Construction de l'image et déploiement (10 à 15 minutes la première fois)…")
    fd, env_file = tempfile.mkstemp(suffix=".yaml")
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            for k, v in env.items():
                f.write(f"{k}: {json.dumps(v)}\n")
        run([
            "run", "deploy", SERVICE, "--source", ".", *common,
            "--allow-unauthenticated",
            "--memory", "4Gi", "--cpu", "2",        # BGE-M3 demande environ 3 Go
            "--min-instances", "0",                 # s'endort sans visite : reste dans le quota gratuit
            "--max-instances", "1",                 # plafonne la facture
            "--concurrency", "10", "--timeout", "300",
            "--cpu-boost",                          # démarrage (chargement du modèle) plus rapide
            "--env-vars-file", env_file,
        ])
    finally:
        os.remove(env_file)

    url = run(["run", "services", "describe", SERVICE, *common[:4], "--format", "value(status.url)"],
              capture=True)
    if env.get("API_URL") != url:
        print("3. Enregistrement de l'adresse publique (API_URL, liens des e-mails)…")
        run(["run", "services", "update", SERVICE, *common, "--update-env-vars", f"API_URL={url}"])
    print(f"\nAPI en ligne : {url}\nVérification : {url}/api/health")


if __name__ == "__main__":
    main()
