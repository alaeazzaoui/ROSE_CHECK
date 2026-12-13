# Déploiement de RoseCheck

Mise en ligne gratuite, en trois services :

| Partie | Service | Offre gratuite | Adresse obtenue |
|---|---|---|---|
| Base de données (PostgreSQL + pgvector) | [Neon](https://neon.tech) | 0,5 Go | `postgresql://…neon.tech/neondb` |
| API (FastAPI + modèle BGE-M3) | [Hugging Face Spaces](https://huggingface.co/spaces) (Docker) | 2 vCPU, 16 Go de RAM | `https://<compte>-rosecheck-api.hf.space` |
| Interface (React) | [Vercel](https://vercel.com) | illimitée pour un projet personnel | `https://<projet>.vercel.app` |
| E-mails | [Brevo](https://www.brevo.com) (API HTTP) ; secours : relais Gmail (Apps Script) | 300 e-mails / jour | |
| Rappels quotidiens | GitHub Actions | | |

**Pourquoi ces choix.** Le modèle d'embeddings BGE-M3 demande environ 3 Go de mémoire : les offres gratuites
habituelles pour une API (512 Mo) ne suffisent pas, alors qu'un Space Hugging Face en offre 16. Neon fournit
PostgreSQL avec l'extension pgvector. Hugging Face bloque les ports SMTP sortants : les e-mails passent donc
par HTTPS : l'API de Brevo (`app/mailer.py`), ou à défaut un petit script Google Apps Script qui envoie
depuis le compte Gmail de l'équipe (`docs/relais-gmail.gs`). Si `MAIL_RELAY_URL` est rempli, le relais
est utilisé en priorité ; sinon, Brevo.

**Limites à connaître.** Un Space gratuit se met en veille après 48 h sans visite : la première visite le
réveille en 1 à 2 minutes (le workflow des rappels le réveille chaque jour). Le quota gratuit de Gemini limite
le nombre de questions par minute.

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
   Région : **AWS US East (N. Virginia)**, la plus proche des serveurs de Hugging Face.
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

## 3. API : Hugging Face Spaces

1. Créez un compte sur huggingface.co, puis **New Space** :
   - nom : `rosecheck-api` ; SDK : **Docker** (modèle *Blank*) ; matériel : **CPU basic (free)** ;
   - visibilité : **Public** (un Space privé refuse les appels de l'interface). Le code est déjà public sur
     GitHub ; les secrets, eux, restent cachés.
2. L'adresse de l'API sera `https://<compte>-rosecheck-api.hf.space`.
3. *Settings* > *Variables and secrets* :

   | Type | Nom | Valeur |
   |---|---|---|
   | Secret | `DATABASE_URL` | adresse Neon (étape 1) |
   | Secret | `JWT_SECRET`, `HMAC_SECRET`, `ENC_KEY` | étape 0 |
   | Secret | `GEMINI_API_KEY` | votre clé Gemini |
   | Secret | `BREVO_API_KEY` | étape 2 |
   | Variable | `SMTP_FROM` | `RoseCheck <adresse-validee@...>` |
   | Secret | `MAIL_RELAY_URL`, `MAIL_RELAY_SECRET` | seulement si vous utilisez le relais Gmail |
   | Variable | `API_URL` | `https://<compte>-rosecheck-api.hf.space` |
   | Variable | `FRONT_URL` | `https://<projet>.vercel.app` (étape 4) |
   | Variable | `LLM_PROVIDER` | `gemini` |
   | Variable | `LLM_MODEL` | `gemini-3.5-flash-lite` |
   | Variable | `LLM_FALLBACK_MODEL` | `gemini-2.5-flash` |

4. Créez un jeton d'accès Hugging Face en écriture (*Settings* > *Access Tokens* > *Write*).
5. Envoyez le dossier `backend/` sur le Space (depuis la racine du dépôt) :

   ```powershell
   git remote add hf https://huggingface.co/spaces/<compte>/rosecheck-api
   git subtree split --prefix backend -b hf-deploy
   git push hf hf-deploy:main --force
   git branch -D hf-deploy
   ```

   Identifiant : votre nom de compte Hugging Face ; mot de passe : le jeton d'accès.
   `backend/README.md` sert de configuration au Space (SDK Docker, port 7860).

6. La construction prend environ 10 minutes (téléchargement de torch et du modèle). Vérifiez ensuite
   `https://<compte>-rosecheck-api.hf.space/api/health` → `{"status":"ok","database":"ok"}`.

## 4. Interface : Vercel

1. Créez un compte sur vercel.com avec GitHub, puis **Add New** > **Project** > importez le dépôt `ROSE_CHECK`.
2. *Root Directory* : `frontend`. Framework : Vite (détecté).
3. *Environment Variables* : `VITE_API_URL` = `https://<compte>-rosecheck-api.hf.space`.
4. **Deploy**. `frontend/vercel.json` renvoie toutes les adresses vers l'application (sinon, recharger
   `/chat` donnerait une erreur 404).
5. Si l'adresse obtenue diffère de celle indiquée dans `FRONT_URL` (étape 3), corrigez la variable sur le
   Space (il redémarre tout seul). `FRONT_URL` sert aux liens des e-mails et aux autorisations CORS : une
   mauvaise valeur bloque tous les appels de l'interface.

## 5. Rappels quotidiens : GitHub Actions

Sur GitHub, dans le dépôt : *Settings* > *Secrets and variables* > *Actions*.

- **Secrets** : `DATABASE_URL`, `JWT_SECRET`, `HMAC_SECRET`, `ENC_KEY`, `BREVO_API_KEY`, `SMTP_FROM`
  (mêmes valeurs que sur le Space ; ou `MAIL_RELAY_URL` et `MAIL_RELAY_SECRET` pour le relais Gmail).
- **Variables** : `API_URL`, `FRONT_URL`, et `REMINDERS_ENABLED` = `true`.

Le workflow `.github/workflows/rappels.yml` s'exécute chaque jour à 9 h (heure du Maroc). Pour l'essayer :
*Actions* > *Rappels quotidiens* > *Run workflow* (case « Simulation » cochée : rien n'est envoyé).
GitHub suspend les tâches planifiées d'un dépôt sans activité pendant 60 jours : un clic sur *Enable
workflow* les relance.

## 6. Vérifications

1. `…hf.space/api/health` répond `ok`.
2. Sur l'interface : inscription → e-mail de validation reçu → connexion.
3. Assistant : « Comment faire l'autopalpation ? » donne une réponse avec sources, puis « Et à quel moment
   du cycle ? » (question de suite).
4. « Signaler un problème » (bas de la page de connexion) → le signalement apparaît avec
   `python list_reports.py` lancé avec l'adresse Neon :
   `$env:DATABASE_URL="postgresql://..."; .\.venv\Scripts\python.exe list_reports.py`
5. Optionnel : `python eval_run.py` avec `DATABASE_URL` pointant sur Neon rejoue l'évaluation sur la production.

## 7. Mettre à jour

- **Interface** : `git push` sur GitHub suffit, Vercel redéploie automatiquement.
- **API** : refaire les commandes `git subtree split` / `git push hf` de l'étape 3.5.
- **Base** : appliquer les nouvelles migrations de `backend/db/migrations/` sur Neon
  (éditeur SQL de la console Neon, ou `psql "<adresse>" -f <fichier>`).
