# RoseCheck : API

API FastAPI de RoseCheck (assistant RAG de sensibilisation au cancer du sein, rappels, journal, centres,
signalements).

- Déploiement gratuit : Render (`render.yaml` à la racine du dépôt), embeddings par l'API Gemini.
- Option modèle local BGE-M3 : `requirements-bge.txt`, `EMBEDDING_PROVIDER=bge-m3`, `Dockerfile`.

Documentation complète, installation et déploiement : `README.md` et `docs/DEPLOIEMENT.md` à la racine.

Vérifier que l'API répond : `GET /api/health`.
