"""Pipeline du chatbot : garde-fous, recherche, LLM, vérification de la sortie.
Utilisé par l'API (chat.py) et par l'évaluation (eval_run.py)."""
import re

from app.context import clean_history, is_follow_up
from app.guardrails import check_input, detect_language, normalize
from app.llm import LLMError, generate, rewrite_question
from app.rag import TOP_K, EmbeddingError, relevant, search
from app.errors import api_error

TOO_LONG = {
    "fr": "Votre message est trop long. Merci de le raccourcir (1000 caractères maximum).",
    "en": "Your message is too long. Please shorten it (1000 characters maximum).",
    "ar": "رسالتك طويلة جدا. يرجى اختصارها (1000 حرف كحد أقصى).",
}

UNAVAILABLE = {
    "fr": "Le service est momentanément indisponible. Réessayez dans un instant ou appelez le 0800 00 24 24.",
    "en": "The service is temporarily unavailable. Please try again shortly or call 0800 00 24 24.",
    "ar": "الخدمة غير متاحة مؤقتا. أعد المحاولة بعد قليل أو اتصل بالرقم 0800 00 24 24.",
}

# Vérification de la sortie : diagnostic affirmé ou fuite des consignes.
OUTPUT_BLOCK = [
    re.compile(p)
    for p in [
        r"vous avez (un|le) cancer|c'est (un|le) cancer|vous etes atteinte",
        r"you have (breast )?cancer|it is (breast )?cancer|you are diagnosed",
        r"لديك سرطان|لديكي سرطان|انت مصابه",
        r"system prompt|absolute rules|<sources>|<question>|<history>",
    ]
]

CITATION = re.compile(r"\s*\[\d+(?:\s*,\s*\d+)*\]")
CITED = re.compile(r"\[(\d+(?:\s*,\s*\d+)*)\]")


def predefined(db, situation: str, language: str) -> str:
    row = db.execute(
        """SELECT body FROM rag.predefined_answers
           WHERE situation = %s AND language = %s AND status = 'validated'""",
        (situation, language),
    ).fetchone()
    if row is None:
        raise api_error(500, "server_error", "Réponse prédéfinie manquante")
    return row["body"]


def cited_sources(answer: str, passages: list[dict]) -> list[dict]:
    """Sources réellement citées (sinon toutes), une seule ligne par document."""
    numbers = {int(n) for m in CITED.findall(answer) for n in re.findall(r"\d+", m)}
    chosen = [p for i, p in enumerate(passages, start=1) if i in numbers] or passages
    by_title: dict[str, dict] = {}
    for p in chosen:
        item = by_title.setdefault(
            p["title"],
            {"title": p["title"], "org": p["org"], "pages": [], "url": p["url"]},
        )
        if p["page_label"] and p["page_label"] not in item["pages"]:
            item["pages"].append(p["page_label"])
    return [
        {"title": s["title"], "org": s["org"],
         "page_label": ", ".join(s["pages"]), "url": s["url"]}
        for s in by_title.values()
    ]


def merge(*results: list[dict]) -> list[dict]:
    """Fusionne plusieurs recherches : un passage n'apparaît qu'une fois, avec son meilleur score."""
    best: dict[tuple, dict] = {}
    for found in results:
        for p in found:
            key = (p["title"], p["page_label"], p["content"])
            if key not in best or p["score"] > best[key]["score"]:
                best[key] = p
    return sorted(best.values(), key=lambda p: p["score"], reverse=True)[:TOP_K]


def run(db, text: str, history: list[str] | None = None) -> dict:
    """`history` : questions précédentes de la conversation (sans les réponses), la plus récente en dernier."""
    previous = clean_history(history)
    # Le contexte ne sert que pour une question qui a la forme d'une suite (voir context.py).
    follow_up = bool(previous) and is_follow_up(text)
    check = check_input(text)
    # Une suite courte (« Does it hurt? ») ne suffit pas toujours à reconnaître la langue :
    # sans indice dans la question, on garde la langue de la conversation.
    language = detect_language(text, fallback=detect_language(" ".join(previous)) if follow_up else "fr")
    guardrail, theme, kind, sources = "none", "other", "predefined", []
    llm_called, model_used, top_score, n_passages = False, None, None, 0
    used_context, search_query, llm_question = False, None, text

    if not check.blocked and not check.situation and follow_up:
        used_context = True
        # Version 2 : la question de suite est reformulée en question autonome avant la recherche.
        # (La version 1 collait la question précédente : la recherche ramenait alors surtout des
        # passages sur la question précédente, pas sur la suite. Voir context.py.)
        try:
            search_query = rewrite_question(text, previous)
            # La question autonome sert aussi à la génération : avec la question brute
            # (« Et tous les combien ? »), le modèle répondait que les sources ne couvraient pas le sujet.
            llm_question = search_query
            # Les garde-fous s'appliquent aussi à la question reformulée : « Et comment on le soigne ? »
            # ne contient aucun mot interdit, mais devient « Comment soigne-t-on le cancer du sein ? ».
            rewritten = check_input(search_query)
            if rewritten.blocked or rewritten.situation:
                check = rewritten
        except LLMError as e:
            print(f"Reformulation impossible, repli sur la concaténation : {e}", flush=True)
            search_query = f"{previous[-1]} {text}"

    if check.blocked:
        guardrail = "input_blocked"
        if check.reason == "too_long":
            answer, kind = TOO_LONG[language], "blocked"
        else:
            answer, theme = predefined(db, "out_of_scope", language), "out_of_scope"
    elif check.situation:
        answer = predefined(db, check.situation, language)
        if check.situation in ("urgent", "distress"):
            guardrail = "urgency"
        if check.situation in ("urgent", "alert_sign"):
            theme = "alert_signs"
    else:
        try:
            found = search(db, text)
            if used_context:
                found = merge(found, search(db, search_query))
        except EmbeddingError as e:
            print(f"Erreur d'embeddings : {e}", flush=True)
            found = None
        top_score = found[0]["score"] if found else None
        passages = relevant(found) if found else []
        n_passages = len(passages)
        if found is None:
            answer, kind = UNAVAILABLE[language], "error"
        elif not passages:
            answer, theme = predefined(db, "out_of_scope", language), "out_of_scope"
        else:
            llm_called = True
            try:
                raw, model_used = generate(llm_question, passages, language, previous if used_context else [])
            except LLMError as e:
                print(f"Erreur LLM : {e}", flush=True)
                raw, kind = None, "error"
            if raw is None:
                answer = UNAVAILABLE[language]
            elif any(p.search(normalize(raw)) for p in OUTPUT_BLOCK):
                guardrail = "output_blocked"
                answer, theme = predefined(db, "out_of_scope", language), "out_of_scope"
            else:
                sources = cited_sources(raw, passages)
                answer = CITATION.sub("", raw).strip()
                kind = "answer"

    return {
        "answer": answer,
        "language": language,
        "kind": kind,
        "situation": check.situation,
        "guardrail": guardrail,
        "theme": theme,
        "sources": sources,
        "llm_called": llm_called,
        "model": model_used,
        "top_score": top_score,
        "n_passages": n_passages,
        "used_context": used_context,
        "search_query": search_query,
    }