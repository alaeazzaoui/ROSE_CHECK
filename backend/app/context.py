"""Contexte conversationnel : comprendre une question de suite (« Et à quel âge ? »).

Principes :
- Le serveur ne stocke aucune conversation : le navigateur renvoie les dernières questions de
  l'utilisatrice avec chaque message. Ces questions viennent du client : elles repassent par les
  garde-fous d'entrée et celles qui sont bloquées (injection, traitement, trop longues) sont écartées.
- Seules les QUESTIONS précédentes servent de contexte, jamais les réponses (qu'un client
  malveillant pourrait falsifier).
- La question précédente n'est utilisée que si la question actuelle a la forme d'une suite.
  Mesure (BGE-M3, seuil 0,555) : la recherche « question précédente + question actuelle » fait
  passer les suites au-dessus du seuil (« Et tous les combien ? » : 0,387 → 0,639), mais aussi les
  questions hors sujet (« Quelle est la capitale de la France ? » : 0,342 → 0,618). Le score ne
  permet pas de les distinguer ; la forme de la question, si.
"""
import re

from app.guardrails import check_input, normalize

MAX_HISTORY = 3          # questions précédentes prises en compte
MAX_HISTORY_CHARS = 1000
SHORT_QUESTION_WORDS = 3  # « Pourquoi ? », « Et après ? » : trop courtes pour être autonomes

# Mots de liaison en tête de phrase.
_STARTERS = {
    "fr": ("et ", "mais ", "alors ", "donc ", "sinon ", "pareil "),
    "en": ("and ", "but ", "so ", "what about ", "how about ", "also "),
    # « و » collé au mot interrogatif : ومتى، وكيف، وهل…
    "ar": ("ومتي", "وكيف", "وماذا", "وما ", "وهل", "وكم", "واين", "ولماذا", "وايضا", "ثم "),
}
# Mots qui renvoient à ce qui a été dit avant.
_REFERENCES = {
    "ca", "cela", "ceci", "il", "elle", "ils", "elles", "celle", "celui", "ceux", "celles", "le faire",
    "it", "this", "that", "they", "them", "these", "those", "its",
    "هذا", "هذه", "ذلك", "تلك", "هو", "هي", "به", "بها", "منه", "منها",
}
_WORD = re.compile(r"[\w']+", re.UNICODE)


def clean_history(history: list[str] | None) -> list[str]:
    """Dernières questions utilisables, de la plus ancienne à la plus récente."""
    kept = []
    for item in (history or [])[-MAX_HISTORY:]:
        item = (item or "").strip()[:MAX_HISTORY_CHARS]
        if item and not check_input(item).blocked:
            kept.append(item)
    return kept


def is_follow_up(text: str) -> bool:
    """La question a-t-elle la forme d'une suite de la question précédente ?"""
    norm = normalize(text)
    words = _WORD.findall(norm.replace("-", " "))
    if len(words) <= SHORT_QUESTION_WORDS:
        return True
    if any(norm.startswith(s) for starters in _STARTERS.values() for s in starters):
        return True
    joined = " " + " ".join(words) + " "
    return any(f" {ref} " in joined for ref in _REFERENCES)
