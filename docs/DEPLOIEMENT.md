# Déploiement de RoseCheck

Mise en ligne gratuite et **sans carte bancaire** :

| Partie | Service | Offre gratuite | Adresse obtenue |
|---|---|---|---|
| Base de données (PostgreSQL + pgvector) | [Neon](https://neon.tech) | 0,5 Go | `postgresql://…neon.tech/neondb` |
| API (FastAPI) | [Vercel](https://vercel.com) (fonctions Python) | 2 Go, 300 s max par requête | `https://rosecheck-api.vercel.app` |
| Embeddings (recherche RAG) | API Gemini (`gemini-embedding-2`) | quota gratuit par minute | |
| Interface (React) | [Vercel](https://vercel.com) | illimitée pour un projet personnel | `https://<projet>.vercel.app` |
| E-mails | [Brevo](https://www.brevo.com) (API HTTP) ; secours : relais Gmail (Apps Script) | 300 e-mails / jour | |
| Rappels quotidiens | GitHub Actions | | |

**Pourquoi ces choix.** Le RAG a été mis au point avec le modèle d'embeddings local BGE-M3, qui demande
environ 3 Go de mémoire. Les hébergeurs qui offrent autant (Hugging Face Spaces Docker, Google Cloud Run,
Oracle Cloud) exigent désormais un abonnement ou une carte bancaire. En production, les vecteurs sont donc
calculés par l'API d'embeddings de Gemini (`EMBEDDING_PROVIDER=gemini`, la même clé que pour les réponses) :
l'API n'a plus de modèle à charger et tourne en environ 75 Mo. Elle est hébergée en fonctions Python sur
Vercel (Render, prévu au départ via `render.yaml`, a demandé une carte bancaire à la création du service). BGE-M3 reste
disponible (`EMBEDDING_PROVIDER=bge-m3`, `requirements-bge.txt`, `Dockerfile`) ; les deux modèles ont été
comparés sur le jeu d'évaluation (voir le README). Neon fournit PostgreSQL avec l'extension pgvector.
Les e-mails passent par HTTPS (l'API de Brevo, `app/mailer.py`), ou à défaut par un petit script Google
Apps Script qui envoie depuis le compte Gmail de l'équipe (`docs/relais-gmail.gs`). Si `MAIL_RELAY_URL` est
rempli, le relais est utilisé en priorité ; sinon, Brevo.

**Limites à connaître.** Sur Vercel, chaque requête peut démarrer une nouvelle instance (démarrage à froid de
1 à 3 secondes). La limite anti-rafale des signalements est gardée en mémoire par instance : elle reste
indicative. La notification d'un signalement est envoyée avant la réponse (environ 1 seconde de plus). Le quota
gratuit de Gemini limite le nombre de questions par minute.

---

## 0. Préparer les secrets de production

La production utilise des **secrets neufs**, différents de ceux du poste local. Générez-en trois :

```powershell
cd backend
.\.venv\Scripts\python.exe -c "import secrets; [print(n, secrets.token_hex(32)) for n in ('JWT_SECRET', 'HMAC_SECRET', 'ENC_KEY')]"
```

Gardez-les dans un gestionnaire de mots de passe. **Ne changez plus `ENC_KEY` ni `HMAC_SECRET` ensuite** :
les données déjà enregistrées deviendraient illisibles.

## 1. Base de données : Neon

1. Créez un compte sur neon.tech, puis un projet `rosecheck` (PostgreSQL 16 ou plus).
   Région : **AWS US East (N. Virginia)**, à côté des fonctions Vercel (région par défaut `iad1`, Washington).
2. Dans *Connection Details*, copiez l'adresse de connexion **directe** (décochez *Connection pooling*) :
   `postgresql://neondb_owner:…@ep-….us-east-1.aws.neon.tech/neondb?sslmode=require`
3. Créez le schéma et copiez les données de référence depuis votre base locale (Docker doit tourner) :

   ```powershell
   cd backend
   .\.venv\Scripts\python.exe deploy_db.py "postgresql://neondb_owner:...@ep-....neon.tech/neondb?sslmode=require"
   ```

   Le script crée les tables, puis copie le corpus (6 documents, 243 passages avec leurs vecteurs), les
   12 réponses prédéfinies, les centres et les unités mobiles. Il ne copie **aucun compte ni donnée
   personnelle**. On peut le relancer sans risque.
4. Appliquez la migration des vecteurs Gemini puis calculez-les (environ 2 minutes, quota gratuit) :

   ```powershell
   psql "<adresse Neon>" -f db/migrations/006_gemini_embeddings.sql   # ou l'éditeur SQL de la console Neon
   .\.venv\Scripts\python.exe embed_corpus.py "<adresse Neon>"
   ```

## 2. E-mails

### Option retenue : Brevo

1. Créez un compte sur brevo.com (plan gratuit). L'activation peut demander une vérification par téléphone.
2. *Expéditeurs, domaine, IP* > *Expéditeurs* : ajoutez et validez l'adresse d'expédition.
3. *SMTP et API* > *Clés API* > *Générer une nouvelle clé API* (accès complet, ou au moins l'envoi d'e-mails
   transactionnels). Copiez la clé entière (environ 90 caractères, elle n'est affichée qu'une fois) dans
   `BREVO_API_KEY`, et l'expéditeur validé dans `SMTP_FROM` (`RoseCheck <adresse@...>`).
4. Sans domaine à vous, les e-mails envoyés « au nom » d'une adresse Gmail peuvent arriver en spam.

### Secours : relais Gmail (Google Apps Script)

À utiliser si Brevo n'est pas disponible. Laissez `MAIL_RELAY_URL` vide si vous utilisez Brevo.

1. Avec le compte Gmail qui enverra les e-mails, ouvrez https://script.google.com > **Nouveau projet**.
   Renommez-le `RoseCheck e-mails`.
2. Remplacez le contenu de `Code.gs` par celui de [`docs/relais-gmail.gs`](relais-gmail.gs). Enregistrez.
3. **Paramètres du projet** (roue dentée) > **Propriétés du script** > *Ajouter* :
   nom `RELAY_SECRET`, valeur = `MAIL_RELAY_SECRET` de `backend/.env.production` (secret long et aléatoire).
4. Revenez à l'éditeur, choisissez la fonction `autoriser` dans la liste, cliquez **Exécuter** et acceptez
   les autorisations (« Google n'a pas validé cette application » > *Paramètres avancés* > *Accéder à
   RoseCheck e-mails* : normal, c'est votre propre script).
5. **Déployer** > **Nouveau déploiement** > type **Application Web** :
   *Exécuter en tant que* : **Moi** ; *Qui a accès* : **Tout le monde**. Déployez, puis copiez l'URL
   (`https://script.google.com/macros/s/…/exec`) dans `MAIL_RELAY_URL` de `backend/.env.production`.
   « Tout le monde » est nécessaire pour que l'API puisse l'appeler ; sans le secret, le script refuse d'envoyer.
6. Si vous modifiez le script plus tard : *Déployer* > *Gérer les déploiements* > modifier > *Nouvelle version*
   (l'URL ne change pas).

## 3. API : Vercel

1. Sur vercel.com (compte GitHub), **Add New** > **Project** > importez le dépôt `ROSE_CHECK`.
2. **Project Name** : `rosecheck-api`. **Root Directory** : `backend`. Framework : FastAPI (détecté : Vercel
   trouve l'application `app` dans `app/main.py`, lit `requirements.txt` et `.python-version`).
3. **Environment Variables** : collez le contenu de `backend/.env.vercel` (fichier local, jamais versionné :
   `EMBEDDING_PROVIDER`, `LLM_*`, `DATABASE_URL`, `JWT_SECRET`, `HMAC_SECRET`, `ENC_KEY`, `GEMINI_API_KEY`,
   `BREVO_API_KEY`, `SMTP_FROM`, `REPORTS_EMAIL`). Ajoutez `FRONT_URL` après l'étape 4.
4. **Deploy**, puis vérifiez `https://rosecheck-api.vercel.app/api/health` → `{"status":"ok","database":"ok"}`.
   `API_URL` est déduite de l'adresse de production fournie par Vercel.

Alternative : `render.yaml` décrit le même service pour Render (offre gratuite, si votre compte n'exige pas
de carte).

## 4. Interface : Vercel

1. Créez un compte sur vercel.com avec GitHub, puis **Add New** > **Project** > importez le dépôt `ROSE_CHECK`.
2. *Root Directory* : `frontend`. Framework : Vite (détecté).
3. *Project Name* : `rosecheck`. *Environment Variables* : `VITE_API_URL` = `https://rosecheck-api.vercel.app`.
4. **Deploy**. `frontend/vercel.json` renvoie toutes les adresses vers l'application (sinon, recharger
   `/chat` donnerait une erreur 404).
5. Si l'adresse obtenue diffère de celle indiquée dans `FRONT_URL` (étape 3), corrigez la variable sur
   le projet `rosecheck-api` (*Settings* > *Environment Variables*), puis *Redeploy*. `FRONT_URL` sert aux liens des e-mails et aux autorisations CORS : une
   mauvaise valeur bloque tous les appels de l'interface.

## 5. Rappels quotidiens : GitHub Actions

Sur GitHub, dans le dépôt : *Settings* > *Secrets and variables* > *Actions*.

- **Secrets** : `DATABASE_URL`, `JWT_SECRET`, `HMAC_SECRET`, `ENC_KEY`, `BREVO_API_KEY`, `SMTP_FROM`
  (mêmes valeurs que sur le projet `rosecheck-api` ; ou `MAIL_RELAY_URL` et `MAIL_RELAY_SECRET` pour le relais Gmail).
- **Variables** : `API_URL`, `FRONT_URL`, et `REMINDERS_ENABLED` = `true`.

Le workflow `.github/workflows/rappels.yml` s'exécute chaque jour à 9 h (heure du Maroc). Pour l'essayer :
*Actions* > *Rappels quotidiens* > *Run workflow* (case « Simulation » cochée : rien n'est envoyé).
GitHub suspend les tâches planifiées d'un dépôt sans activité pendant 60 jours : un clic sur *Enable
workflow* les relance.

## 6. Vérifications

1. `https://rosecheck-api.vercel.app/api/health` répond `ok`.
2. Sur l'interface : inscription → e-mail de validation reçu → connexion.
3. Assistant : « Comment faire l'autopalpation ? » donne une réponse avec sources, puis « Et à quel moment
   du cycle ? » (question de suite).
4. « Signaler un problème » (bas de la page de connexion) → le signalement apparaît avec
   `python list_reports.py` lancé avec l'adresse Neon :
   `$env:DATABASE_URL="postgresql://..."; .\.venv\Scripts\python.exe list_reports.py`
5. Optionnel : `python eval_run.py` avec `DATABASE_URL` pointant sur Neon rejoue l'évaluation sur la production.

## 7. Mettre à jour

- **Interface** : `git push` sur GitHub suffit, Vercel redéploie automatiquement.
- **API** : `git push` aussi : Vercel redéploie automatiquement les deux projets.
- **Base** : appliquer les nouvelles migrations de `backend/db/migrations/` sur Neon
  (éditeur SQL de la console Neon, ou `psql "<adresse>" -f <fichier>`).
