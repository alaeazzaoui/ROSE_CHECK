import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { CheckCircle2, Flag, Loader2, X } from "lucide-react";
import { api } from "@/lib/api";
import { REPORT_CATEGORIES, type ReportCategory } from "@/lib/reports";

type FormProps = {
  category?: ReportCategory;
  // Réponse du chatbot signalée : seul son identifiant est envoyé, jamais le texte de la conversation.
  interactionId?: string;
  // Page où le problème a eu lieu (chemin seul).
  page: string;
  // Après l'envoi : bouton « Fermer » (fenêtre) ou « Retour » (page).
  doneLabel: string;
  onDone: () => void;
};

// Formulaire de signalement, utilisé par la page /signaler et par la fenêtre du chat.
export function ReportForm({ category = "bug", interactionId, page, doneLabel, onDone }: FormProps) {
  const { t, i18n } = useTranslation();
  const [cat, setCat] = useState<ReportCategory>(category);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  const tooShort = text.trim().length < 5;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (tooShort || sending) return;
    setSending(true);
    setError("");
    try {
      await api("/api/reports", {
        category: cat,
        description: text.trim(),
        page,
        language: ["fr", "ar", "en"].includes(i18n.language) ? i18n.language : "fr",
        ...(interactionId ? { interaction_id: interactionId } : {}),
      });
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("errors.server_error"));
    } finally {
      setSending(false);
    }
  }

  if (sent) {
    return (
      <div className="py-6 text-center">
        <CheckCircle2 size={40} className="mx-auto text-emerald-500" />
        <p className="mt-3 font-semibold text-gray-900">{t("report.sentTitle")}</p>
        <p className="mt-1 text-sm text-gray-600">{t("report.sentText")}</p>
        <button
          onClick={onDone}
          className="mt-5 h-11 w-full rounded-2xl bg-pink-600 text-sm font-semibold text-white hover:bg-pink-700"
        >
          {doneLabel}
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <fieldset>
        <legend className="text-sm font-semibold text-gray-800">{t("report.categoryLabel")}</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {REPORT_CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCat(c)}
              aria-pressed={cat === c}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                cat === c
                  ? "border-pink-600 bg-pink-600 text-white"
                  : "border-pink-200 bg-white text-gray-700 hover:bg-pink-50"
              }`}
            >
              {t(`report.categories.${c}`)}
            </button>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor="report-text" className="text-sm font-semibold text-gray-800">
          {t("report.descriptionLabel")}
        </label>
        <textarea
          id="report-text"
          autoFocus
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={2000}
          rows={6}
          placeholder={t("report.placeholder")}
          className="mt-2 w-full resize-none rounded-2xl border border-pink-200 p-3 text-sm outline-none focus:border-pink-500 focus:ring-2 focus:ring-pink-100"
        />
        <div className="mt-1 flex justify-between gap-3 text-xs text-gray-500">
          <span>{t("report.privacy")}</span>
          <span className="shrink-0">{text.length}/2000</span>
        </div>
        {interactionId && <p className="mt-2 text-xs text-gray-500">{t("report.answerAttached")}</p>}
      </div>

      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      <button
        type="submit"
        disabled={tooShort || sending}
        className="flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-pink-600 text-sm font-semibold text-white hover:bg-pink-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {sending && <Loader2 size={16} className="animate-spin" />} {t("report.send")}
      </button>
    </form>
  );
}

type DialogProps = {
  open: boolean;
  onClose: () => void;
  category?: ReportCategory;
  interactionId?: string;
};

// Fenêtre par-dessus la page : utilisée dans le chat, où changer de page effacerait la conversation
// (elle n'est enregistrée nulle part).
export function ReportProblemDialog(props: DialogProps) {
  return props.open ? <ReportDialog {...props} /> : null;
}

function ReportDialog({ onClose, category, interactionId }: DialogProps) {
  const { t } = useTranslation();
  const { pathname } = useLocation();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-title"
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <h2 id="report-title" className="flex items-center gap-2 text-lg font-bold text-gray-900">
            <Flag size={18} className="text-pink-600" /> {t("report.title")}
          </h2>
          <button onClick={onClose} aria-label={t("report.close")} className="rounded-full p-1.5 text-gray-500 hover:bg-gray-100">
            <X size={18} />
          </button>
        </div>
        <ReportForm
          category={category}
          interactionId={interactionId}
          page={pathname}
          doneLabel={t("report.close")}
          onDone={onClose}
        />
      </div>
    </div>
  );
}

type LinkProps = {
  className?: string;
  category?: ReportCategory;
};

// Lien vers la page /signaler, qui garde la page d'origine (pour le signalement et le bouton Retour).
export function ReportProblemLink({ className, category }: LinkProps) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const params = new URLSearchParams({ depuis: pathname });
  if (category) params.set("categorie", category);
  return (
    <Link to={`/signaler?${params}`} className={className}>
      <Flag size={16} className="shrink-0" /> {t("report.open")}
    </Link>
  );
}
