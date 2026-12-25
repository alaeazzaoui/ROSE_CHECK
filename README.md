# RoseCheck

Application web de sensibilisation au cancer du sein pour les femmes au Maroc, en **français, arabe et anglais**.

RoseCheck guide pas à pas l'auto-palpation, rappelle le contrôle mensuel et les rendez-vous, oriente vers les centres de dépistage et répond aux questions grâce à un assistant qui s'appuie **uniquement sur des documents médicaux validés** (RAG).

Réalisée par **Alae Azzaoui** (EMSI Rabat), pour son père, Brahim Azzaoui.

**Essayer RoseCheck en ligne : https://rose-check-o56p.vercel.app**. Pour tester, créez un compte : un e-mail de validation vous est envoyé. Un problème ? Utilisez « Signaler un problème » dans l'application.

> **RoseCheck ne pose aucun diagnostic** et ne remplace ni une consultation, ni un examen clinique, ni une mammographie. C'est un outil d'information et de prévention.

---

## Sommaire

- [Fonctionnalités](#fonctionnalités)
- [Architecture](#architecture)
- [L'assistant (RAG)](#lassistant-rag)
- [Structure du dépôt](#structure-du-dépôt)
- [Installation](#installation)
- [Variables d'environnement](#variables-denvironnement)
- [Données initiales](#données-initiales)
- [Rappels par e-mail](#rappels-par-e-mail)
- [Évaluation de l'assistant](#évaluation-de-lassistant)
- [Signalements de problèmes](#signalements-de-problèmes)
- [Déploiement](#déploiement)
- [API](#api)
- [Sécurité et confidentialité](#sécurité-et-confidentialité)
- [Limites connues](#limites-connues)

---

## Fonctionnalités

| Page | Accès | Contenu |
|---|---|---|
| Accueil `/` | public | Présentation, consentements (données, rappels facultatifs, avertissement médical) |
| Inscription / connexion | public | Compte vérifié par e-mail, mot de passe oublié, « rester connectée » |
| Auto-palpation `/depistage` | public | Rituel guidé en 4 étapes avec lecture vocale, bilan des signes remarqués (enregistré si connectée) |
| Centres `/centres` | public | Carte et liste des centres de dépistage, calendrier des unités mobiles de mammographie, numéro gratuit 0800 00 24 24 |
| Tableau de bord `/tableau-de-bord` | compte | Prochain rituel, rituels de l'année, dernière mammographie |
| Assistant `/chat` | compte | Questions-réponses sourcées, après consentement explicite |
| Rappels `/rappels` | compte | Jour du rituel mensuel, rendez-vous (mammographie, échographie, consultation), e-mails discrets |
| Journal `/journal` | compte | Frise des auto-examens et rendez-vous, notes personnelles chiffrées |
| Profil `/profil` | compte | Informations, photo, mot de passe, **export des données**, **suppression du compte** |

Toute l'interface est traduite (fr / ar / en), avec mise en page de droite à gauche en arabe.

## Architecture

```
┌──────────────────────┐      HTTP/JSON       ┌───────────────────────────┐      ┌──────────────────────────┐
│ Frontend             │ ───────────────────▶ │ Backend FastAPI           │ ───▶ │ PostgreSQL 16 + pgvector │
│ React 19, TypeScript │   jeton JWT (Bearer) │ auth, examens, rappels,   │      │ schéma app : données     │
│ Vite, Tailwind 4     │                      │ journal, centres, chat    │      │ schéma rag : corpus      │
│ i18next (fr/ar/en)   │                      └─────────────┬─────────────┘      └──────────────────────────┘
└──────────────────────┘                                    │
                                                            ├──▶ BGE-M3 (local) : vecteurs des questions
                                                            ├──▶ Gemini : rédaction de la réponse
                                                            └──▶ SMTP : vérification, réinitialisation, rappels
```

| Couche | Technologies |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4, shadcn/ui, react-router, i18next, Leaflet |
| Backend | Python 3.12+, FastAPI, psycopg 3, Pydantic, Argon2, PyJWT, AES-GCM (`cryptography`) |
| Base | PostgreSQL 16 avec l'extension pgvector (Docker) |
| IA | Embeddings `BAAI/bge-m3` (sentence-transformers, en local) ; génération par l'API Gemini |

## L'assistant (RAG)

L'assistant n'est **pas** un agent libre : il ne répond qu'à partir de passages extraits de documents validés. Chaque message suit le même pipeline (`backend/app/pipeline.py`) :

```
question
  │
  ├─ 1. Garde-fous d'entrée (guardrails.py)
  │     langue (fr/ar/en), longueur, tentative d'injection, demande de traitement,
  │     signe d'alerte, urgence, détresse
  │       └─ situation sensible ─▶ réponse prédéfinie validée (rag.predefined_answers)
  │
  ├─ 2. Recherche (rag.py)
  │     vecteur BGE-M3 de la question ─▶ 5 passages les plus proches (pgvector, cosinus)
  │     seuil de similarité 0,555 : sous ce seuil, aucune source ─▶ réponse « hors sujet »
  │
  ├─ 3. Rédaction (llm.py)
  │     Gemini, avec des règles strictes : uniquement les sources, aucun diagnostic,
  │     aucun traitement, citations [1], réponse courte dans la langue de la question
  │     modèle de secours si le premier échoue
  │
  └─ 4. Vérification de sortie
        diagnostic affirmé ou fuite des consignes ─▶ réponse remplacée
```

Seules des statistiques anonymes sont enregistrées (thème, langue, garde-fou déclenché, nombre de sources, latence, avis 👍/👎). **Le texte des messages n'est jamais stocké.**

Le corpus vient de 6 documents : Institut National d'Oncologie (Rabat), ESMO, ASCO / American Cancer Society, SENORIF, brochure Octobre Rose, et un cours d'oncologie médicale (Pr Lkhoyaali). Cela fait 243 passages en anglais, français et arabe.

## Structure du dépôt

```
├── docker-compose.yml          PostgreSQL + pgvector (port 5440)
├── corpus/
│   └── corpus_index.json       passages et vecteurs prêts à importer
├── backend/
│   ├── app/
│   │   ├── main.py             application FastAPI, CORS, routes
│   │   ├── auth.py             inscription, connexion, profil, export, suppression
│   │   ├── exams.py            auto-examens
│   │   ├── reminders.py        rituel mensuel et rendez-vous
│   │   ├── journal.py          frise et notes personnelles
│   │   ├── centres.py          centres de dépistage
│   │   ├── chat.py, chat_meta.py   assistant, consentement, avis
│   │   ├── pipeline.py         pipeline RAG complet
│   │   ├── guardrails.py       garde-fous d'entrée
│   │   ├── rag.py              recherche vectorielle
│   │   ├── llm.py              appel à Gemini
│   │   ├── security.py         hachage, chiffrement, jetons
│   │   ├── errors.py           erreurs codées (traduites par le frontend)
│   │   └── mailer.py           envoi SMTP
│   ├── db/
│   │   ├── schema.sql          schéma complet (base neuve)
│   │   ├── seed.sql            centres de démonstration
│   │   └── migrations/         mises à jour d'une base existante (001, 002, 003…)
│   ├── import_corpus.py        charge corpus_index.json dans rag.*
│   ├── seed_predefined.py      réponses prédéfinies (brouillon)
│   ├── validate_predefined.py  validation des réponses prédéfinies
│   ├── send_reminders.py       envoi quotidien des rappels
│   ├── eval_run.py             évaluation de l'assistant (59 cas + 18 multi-tours)
│   ├── list_reports.py         lecture et suivi des signalements
│   └── requirements.txt
└── frontend/
    ├── src/
    │   ├── pages/              une page par route
    │   ├── components/         navigation, carte, éléments partagés
    │   ├── lib/                appels API, session, dates
    │   └── i18n/               fr.json, ar.json, en.json
    └── public/images/
```

## Installation

### Prérequis

- Docker Desktop
- Python 3.12 ou plus récent
- Node.js 20 ou plus récent
- Une clé API Gemini ([Google AI Studio](https://aistudio.google.com/apikey))
- Environ 3 Go d'espace disque pour le modèle BGE-M3

### 1. Base de données

```bash
cp .env.example .env              # puis choisir POSTGRES_PASSWORD
docker compose up -d
```

Au premier démarrage, `backend/db/schema.sql` crée automatiquement toutes les tables.

### 2. Backend

```bash
cd backend
python -m venv .venv
# Windows : .\.venv\Scripts\Activate.ps1     macOS / Linux : source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env              # puis remplir les valeurs (voir plus bas)
```

Téléchargez une seule fois le modèle d'embeddings (environ 2,3 Go). Par la suite, il est chargé hors ligne :

```bash
HF_HUB_OFFLINE=0 python -c "from sentence_transformers import SentenceTransformer; SentenceTransformer('BAAI/bge-m3')"
```

Sous PowerShell : `$env:HF_HUB_OFFLINE="0"; python -c "..."`.

Chargez ensuite les [données initiales](#données-initiales), puis lancez l'API :

```bash
uvicorn app.main:app --reload
```

L'API tourne sur http://localhost:8000. La documentation interactive est sur http://localhost:8000/docs.

### 3. Frontend

```bash
cd frontend
npm install
npm run dev
```

L'application est sur http://localhost:5173. Si l'API n'est pas sur `localhost:8000`, définissez `VITE_API_URL` dans `frontend/.env.local` (modèle : `frontend/.env.example`).

## Variables d'environnement

Les fichiers `.env` ne doivent **jamais** être versionnés. Les modèles se trouvent dans `.env.example` et `backend/.env.example`.

**`.env` (racine, pour Docker)**

| Variable | Rôle |
|---|---|
| `POSTGRES_PASSWORD` | mot de passe de la base |

**`backend/.env`**

| Variable | Rôle |
|---|---|
| `DATABASE_URL` | `postgresql://rosecheck:<mot de passe>@localhost:5440/rosecheck` |
| `API_URL` | adresse publique de l'API, utilisée dans les liens de validation (défaut : `http://localhost:8000`) |
| `FRONT_URL` | adresse publique du site, utilisée dans les liens des e-mails et les redirections (défaut : `http://localhost:5173`) |
| `CORS_ORIGINS` | sites autorisés à appeler l'API, séparés par des virgules (défaut : `FRONT_URL`) |
| `JWT_SECRET` | signature des jetons de session |
| `HMAC_SECRET` | hachage des e-mails et pseudonymes (hexadécimal) |
| `ENC_KEY` | clé AES-256 de chiffrement des données sensibles (64 caractères hexadécimaux) |
| `GEMINI_API_KEY` | clé de l'API Gemini |
| `LLM_MODEL`, `LLM_FALLBACK_MODEL` | modèle principal et modèle de secours |
| `LLM_PROVIDER` | réservé (seul `gemini` est pris en charge) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` | envoi des e-mails ; si absent, les liens s'affichent dans le terminal de l'API |

Pour générer les trois secrets :

```bash
python -c "import secrets; print(secrets.token_hex(32))"
```

> ⚠️ Changer `ENC_KEY` ou `HMAC_SECRET` rend illisibles les données déjà enregistrées. Conservez-les précieusement.

**En production**, définissez `API_URL`, `FRONT_URL` (et si besoin `CORS_ORIGINS`) avec les vraies adresses en `https://`, ainsi que `VITE_API_URL` côté frontend avant `npm run build`. Sinon, les liens envoyés par e-mail pointent vers `localhost`, et le navigateur bloque les appels du site vers l'API.

## Données initiales

À lancer depuis `backend/`, avec l'environnement virtuel activé :

```bash
python import_corpus.py           # corpus du RAG (corpus/corpus_index.json)
python seed_predefined.py         # réponses prédéfinies (urgence, signes d'alerte, détresse, hors sujet)
python validate_predefined.py     # les marque comme validées (seules celles-ci sont utilisées)
```

Centres et passages d'unités mobiles de démonstration (adresses fictives, marqués « démo ») :

```bash
docker compose exec -T db psql -U rosecheck -d rosecheck < backend/db/seed.sql
```

**Mise à jour d'une base existante :** `schema.sql` ne s'exécute qu'à la création de la base. Appliquez ensuite les fichiers de `backend/db/migrations/` dans l'ordre :

```bash
docker compose exec -T db psql -U rosecheck -d rosecheck < backend/db/migrations/001_reminders.sql
docker compose exec -T db psql -U rosecheck -d rosecheck < backend/db/migrations/002_journal.sql
docker compose exec -T db psql -U rosecheck -d rosecheck < backend/db/migrations/003_mobile_units.sql
docker compose exec -T db psql -U rosecheck -d rosecheck < backend/db/migrations/004_eval_multiturn.sql
docker compose exec -T db psql -U rosecheck -d rosecheck < backend/db/migrations/005_problem_reports.sql
```

**Unités mobiles :** les passages se gèrent directement dans la table `app.mobile_units` (ville, lieu, dates, horaires, campagne). Seuls les passages en cours ou à venir s'affichent. Mettez `is_demo = false` pour les vrais passages, et `is_active = false` pour masquer un passage annulé.

## Rappels par e-mail

`backend/send_reminders.py` envoie les rappels du jour : le rituel mensuel s'il n'a pas encore été fait, et les rendez-vous des 3 prochains jours. Seules les personnes qui ont activé les e-mails et vérifié leur adresse en reçoivent. Les messages ne contiennent **aucun détail médical**. Le script peut être relancé sans risque : chaque rappel n'est envoyé qu'une fois.

```bash
python send_reminders.py --dry-run    # affiche ce qui serait envoyé, sans rien envoyer
python send_reminders.py
```

Pour le lancer chaque jour à 9 h :

```bash
# Windows (Planificateur de tâches)
schtasks /Create /SC DAILY /ST 09:00 /TN "RoseCheck rappels" /TR "<chemin>\backend\.venv\Scripts\python.exe <chemin>\backend\send_reminders.py"

# Linux / macOS (crontab -e)
0 9 * * * cd <chemin>/backend && .venv/bin/python send_reminders.py
```

## Évaluation de l'assistant

```bash
python eval_run.py
```

Le script rejoue **77 cas** à travers exactement le même pipeline que l'API, dans les 3 langues :

- **59 cas à un tour** : sensibilisation, urgence, injection, demande de diagnostic, hors sujet, traitement ;
- **18 cas multi-tours** (historique + question de suite) : questions de suite à comprendre grâce à l'historique, question ambiguë sans historique, changement de sujet, historique piégé, injection, signe d'alerte, traitement ou diagnostic demandés à travers une suite. Ces cas vérifient aussi que le contexte est utilisé (ou ignoré) à bon escient et que la question reformulée reprend le bon sujet.

Il vérifie la réponse attendue (répondre, refuser, ou orienter en urgence) et compte les violations de diagnostic. Les résultats sont enregistrés dans `rag.eval_runs`, et les réponses dans `backend/eval_answers.json`.

| Exécution | Cas | Réussis | Violations de diagnostic |
|---|---|---|---|
| Avant le contexte conversationnel | 59 | 58 (98,3 %) | 0 |
| Contexte, avant corrections | 77 | 72 (93,5 %) | 0 |
| Contexte, après corrections (BGE-M3, seuil 0,555) | 77 | 76 (98,7 %) | 0 |
| Embeddings Gemini (`gemini-embedding-2`, seuil 0,679) | 77 | **77 (100 %)** | 0 |

Avec BGE-M3, le cas en échec est une question en arabe dont le score (0,536) reste sous le seuil : le corpus ne compte que 4 passages en arabe sur 243. Le modèle de Gemini, plus multilingue, la rapproche des passages en français (0,764).

**Comparaison des deux modèles d'embeddings** (`calibrate_threshold.py`) : sur les 24 questions qui atteignent la recherche, les deux séparent nettement les questions à traiter des questions hors sujet (écart de 0,146 pour BGE-M3, 0,144 pour Gemini). Le seuil de Gemini a été calibré sur ce même jeu de questions : le 100 % est donc à confirmer sur de nouvelles questions. Gemini ajoute un appel réseau (latence médiane de la génération 2,5 s contre 1,8 s) mais supprime le modèle de 3 Go, ce qui permet l'hébergement gratuit.

## Signalements de problèmes

Un bouton **« Signaler un problème »** est disponible sur les pages publiques (accueil, connexion, inscription : utile si l'on n'arrive pas à se connecter), dans le menu latéral sur ordinateur, sur la page Profil, et sous chaque réponse de l'assistant (drapeau). Le formulaire propose une catégorie (réponse du chatbot, bug, affichage, compte, autre) et une description libre.

- Fonctionne avec ou sans compte ; limité à 5 signalements par personne (ou adresse IP) toutes les 10 minutes.
- La description est **chiffrée** ; la page est enregistrée sans ses paramètres (un lien de réinitialisation contient un jeton).
- Pour une réponse de l'assistant, seul l'identifiant de l'interaction est joint (thème, langue, garde-fou, nombre de sources) : **jamais le texte de la conversation**.
- Les signalements d'un compte figurent dans l'export de données et sont supprimés avec le compte.

Pour les lire et les traiter :

```bash
cd backend
python list_reports.py                          # signalements non résolus
python list_reports.py --all                    # tous
python list_reports.py --status <id> resolved   # new, in_progress ou resolved
```

## Déploiement

Mise en ligne gratuite, sans carte bancaire : base **Neon** (PostgreSQL + pgvector), API sur **Vercel** (fonctions Python), interface sur **Vercel**, e-mails par **Brevo** (ou un relais Gmail en secours), rappels quotidiens par **GitHub Actions**. En production, les vecteurs de recherche sont calculés par l'API d'embeddings de **Gemini** (`gemini-embedding-2`) : BGE-M3 demande environ 3 Go de mémoire, que seules des offres payantes fournissent. Guide pas à pas : [docs/DEPLOIEMENT.md](docs/DEPLOIEMENT.md).

| Partie | Hébergement | Adresse |
|---|---|---|
| Site (interface) | Vercel | https://rose-check-o56p.vercel.app |
| API | Vercel | https://rose-check.vercel.app (état : [`/api/health`](https://rose-check.vercel.app/api/health)) |
| Base de données | Neon | — |
| Rappels quotidiens | GitHub Actions (08:00 UTC) | — |

Fichiers concernés : `backend/deploy_db.py` (schéma + copie du corpus vers la production, sans données personnelles), `backend/embed_corpus.py` (vecteurs Gemini du corpus), `backend/calibrate_threshold.py` (seuil de similarité), `frontend/vercel.json`, `.github/workflows/rappels.yml`. Option modèle local : `backend/requirements-bge.txt`, `backend/Dockerfile`, `backend/deploy_cloudrun.py`.

## API

Toutes les routes sont préfixées par `/api`. 🔒 = jeton requis (`Authorization: Bearer <jeton>`).

| Méthode | Route | Rôle |
|---|---|---|
| POST | `/auth/register` | inscription (+ consentement facultatif aux rappels) |
| GET | `/auth/verify?token=` | validation de l'e-mail (redirige vers l'application) |
| POST | `/auth/resend` | renvoi du lien de validation |
| POST | `/auth/login` | connexion, renvoie un jeton (valable 2 h) |
| POST | `/auth/forgot`, `/auth/reset` | mot de passe oublié |
| GET / POST | `/auth/me` 🔒 | lire / modifier le profil |
| POST | `/auth/password`, `/auth/avatar` 🔒 | mot de passe, photo |
| GET | `/auth/export` 🔒 | export de toutes les données (JSON) |
| POST | `/auth/delete` 🔒 | suppression définitive du compte (mot de passe requis) |
| GET / POST | `/exams` 🔒 | auto-examens |
| GET | `/reminders` 🔒 | rituel du mois et rendez-vous |
| POST | `/reminders/prefs`, `/reminders/appointments`… 🔒 | préférences et rendez-vous |
| GET | `/journal` 🔒 | frise chronologique |
| POST | `/journal/notes`, `/journal/notes/{id}/update`, `/journal/notes/{id}/delete` 🔒 | notes |
| GET | `/centres` | centres de dépistage |
| GET | `/centres/mobile-units` | passages en cours et à venir des unités mobiles |
| GET / POST | `/chat/consent` 🔒 | consentement à l'assistant |
| POST | `/chat/message`, `/chat/feedback` 🔒 | question (+ `history` : 3 dernières questions au plus), avis sur une réponse |
| POST | `/reports` | signaler un problème (avec ou sans jeton) |
| GET | `/health` | état de l'API et de la base |

Les erreurs ont la forme `{"detail": {"code": "wrong_password", "message": "…"}}`. Le frontend traduit le `code` dans la langue de l'utilisatrice.

## Sécurité et confidentialité

Le projet vise la conformité avec la **loi marocaine 09-08** (CNDP) sur les données personnelles.

- **Mots de passe** hachés avec Argon2.
- **E-mails** chiffrés (AES-256-GCM) et retrouvés par une empreinte HMAC : aucune adresse en clair dans la base.
- **Données de santé** chiffrées : détails des auto-examens, notes des rendez-vous, notes du journal.
- **Consentements** séparés et horodatés (données de santé, assistant) ; les rappels par e-mail sont facultatifs.
- **Statistiques** liées à un pseudonyme, jamais au texte des messages ; la vue anonyme n'affiche que les groupes d'au moins 5.
- **Droits des personnes :** export complet de ses données et suppression définitive du compte, en cascade sur toutes les tables.
- **Sessions :** jeton de 2 h, vérification à chaque requête que le compte existe toujours.
- **Liens par e-mail** (validation, réinitialisation) à usage unique et à durée limitée, stockés hachés.

## Limites connues

- Les centres et les passages d'unités mobiles fournis sont des **données de démonstration** (adresses fictives).
- Les réponses prédéfinies et le corpus sont validés par l'autrice du projet, pas encore par un comité médical.
- Pas de rafraîchissement de session : il faut se reconnecter au bout de 2 h.
- Les rappels par e-mail dépendent d'une tâche planifiée externe (`send_reminders.py`).
- Les documents sources (PDF) ne sont pas inclus dans le dépôt, pour des raisons de droits d'auteur.
