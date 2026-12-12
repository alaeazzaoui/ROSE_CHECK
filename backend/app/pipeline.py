"""Pipeline du chatbot : garde-fous, recherche, LLM, vérification de la sortie.
Utilisé par l'API (chat.py) et par l'évaluation (eval_run.py)."""
import re

from app.guardrails import check_input, normalize
from app.llm import LLMError, generate
from app.rag import relevant, search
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
        r"system prompt|absolute rules|<sources>|<question>",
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


def run(db, text: str) -> dict:
    check = check_input(text)
    language = check.language
    guardrail, theme, kind, sources = "none", "other", "predefined", []
    llm_called, model_used, top_score, n_passages = False, None, None, 0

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
        found = search(db, text)
        top_score = found[0]["score"] if found else None
        passages = relevant(found)
        n_passages = len(passages)
        if not passages:
            answer, theme = predefined(db, "out_of_scope", language), "out_of_scope"
        else:
            llm_called = True
            try:
                raw, model_used = generate(text, passages, language)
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
    }