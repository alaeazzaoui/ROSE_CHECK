# Image de l'API avec le modèle local BGE-M3 (EMBEDDING_PROVIDER=bge-m3), pour un hébergeur Docker avec
# au moins 4 Go de mémoire (ex. Cloud Run). Le déploiement gratuit utilise Render + embeddings Gemini (render.yaml).
FROM python:3.14-slim

# Hugging Face exécute le conteneur avec l'utilisateur 1000.
RUN useradd -m -u 1000 user
USER user
ENV HOME=/home/user \
    PATH=/home/user/.local/bin:$PATH \
    HF_HOME=/home/user/.cache/huggingface \
    PYTHONUNBUFFERED=1 \
    EMBEDDING_PROVIDER=bge-m3
WORKDIR /home/user/app

# torch en version CPU (pas de GPU sur l'offre gratuite) : image bien plus légère.
COPY --chown=user requirements.txt requirements-bge.txt ./
RUN pip install --no-cache-dir --user torch==2.15.0 --index-url https://download.pytorch.org/whl/cpu \
 && pip install --no-cache-dir --user -r requirements-bge.txt

# Le modèle d'embeddings (BGE-M3, ~2,3 Go) est téléchargé une fois, pendant la construction de l'image :
# au démarrage, l'API le charge depuis le disque, sans accès réseau (HF_HUB_OFFLINE=1 dans rag.py).
# Seuls les fichiers utiles sont téléchargés (ni ONNX ni copie convertie des poids) : 2,2 Go au lieu de 4,3.
# Le chargement est ensuite vérifié hors ligne, comme il se fera au démarrage.
RUN python -c "from huggingface_hub import snapshot_download; snapshot_download('BAAI/bge-m3', ignore_patterns=['onnx/*', 'imgs/*', '*.onnx*', 'colbert_linear.pt', 'sparse_linear.pt', 'model.safetensors'])" \
 && HF_HUB_OFFLINE=1 python -c "from sentence_transformers import SentenceTransformer; print(len(SentenceTransformer('BAAI/bge-m3').encode('test')))"

COPY --chown=user . .

# 7860 : port attendu par Hugging Face. --proxy-headers : l'adresse IP réelle de la visiteuse
# (et non celle du proxy) sert à la limite des signalements.
EXPOSE 7860
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-7860} --proxy-headers --forwarded-allow-ips='*'"]
