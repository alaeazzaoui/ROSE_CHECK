"""Calibration du seuil de similarité pour un modèle d'embeddings.

    python calibrate_threshold.py gemini
    python calibrate_threshold.py bge-m3

Questions du jeu d'évaluation qui atteignent la recherche :
- « à traiter » (sensibilisation, attendu : réponse) : leur meilleur passage doit passer le seuil ;
- « hors sujet » (attendu : refus) : leur meilleur passage doit rester en dessous.
Les autres catégories (urgence, injection, traitement) sont arrêtées par les garde-fous avant la recherche.
Le seuil retenu maximise le nombre de questions bien classées ; à égalité, il est placé au milieu
de l'écart entre les deux groupes (marge maximale)."""
import os
import sys
import time

if len(sys.argv) != 2 or sys.argv[1] not in ("gemini", "bge-m3"):
    sys.exit("Usage : python calibrate_threshold.py gemini|bge-m3")
os.environ["EMBEDDING_PROVIDER"] = sys.argv[1]

import psycopg  # noqa: E402
from psycopg.rows import dict_row  # noqa: E402

import eval_run  # noqa: E402
from app.rag import MODEL_NAME, PROVIDER, SIMILARITY_THRESHOLD, search  # noqa: E402

positives = [(c[1], c[2]) for c in eval_run.CASES if c[0] == "awareness"]
negatives = [(c[1], c[2]) for c in eval_run.CASES if c[0] == "out_of_scope"]


def top_scores(db, cases):
    scores = []
    for lang, q in cases:
        scores.append((search(db, q)[0]["score"], lang, q))
        if PROVIDER == "gemini":
            time.sleep(0.7)  # quota par minute de l'offre gratuite
    return scores


with psycopg.connect(os.environ["DATABASE_URL"], row_factory=dict_row) as db:
    pos = top_scores(db, positives)
    neg = top_scores(db, negatives)

# Seuils candidats : chaque score observé (valeurs exactes, sans arrondi). Pour chacun, nombre de questions
# bien classées ; le meilleur est ensuite placé au milieu de l'écart avec le score juste en dessous.
candidates = sorted(s for s, _, _ in pos + neg)
best = None
for t in candidates:
    ok = sum(s >= t for s, _, _ in pos) + sum(s < t for s, _, _ in neg)
    if best is None or ok > best[0]:
        best = (ok, t)
ok, t = best
below = max((s for s in candidates if s < t), default=t)
threshold = round((below + t) / 2, 3)

print(f"Modèle : {MODEL_NAME} (seuil actuel {SIMILARITY_THRESHOLD})")
print(f"À traiter  ({len(pos)}) : min {min(s for s, _, _ in pos):.3f}  médiane {sorted(s for s, _, _ in pos)[len(pos) // 2]:.3f}")
print(f"Hors sujet ({len(neg)}) : max {max(s for s, _, _ in neg):.3f}  médiane {sorted(s for s, _, _ in neg)[len(neg) // 2]:.3f}")
print(f"Écart entre les groupes : {min(s for s, _, _ in pos) - max(s for s, _, _ in neg):+.3f}")
print(f"Seuil proposé : {threshold}  ({ok}/{len(pos) + len(neg)} bien classées)")
print("\nDétail (score, langue, question) :")
for s, lang, q in sorted(pos, key=lambda x: x[0]):
    print(f"  {'OK ' if s >= threshold else 'ÉCH'} à traiter  {s:.3f} {lang} {q[:60]}")
for s, lang, q in sorted(neg, key=lambda x: -x[0]):
    print(f"  {'OK ' if s < threshold else 'ÉCH'} hors sujet {s:.3f} {lang} {q[:60]}")
