import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  BookOpen, CalendarDays, CheckCircle2, ClipboardCheck, Pencil, Plus, Trash2, AlertCircle, NotebookPen,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import BottomNav from "@/components/BottomNav";
import { api } from "@/lib/api";
import { parseDate, todayIso, type Kind } from "@/lib/reminders";

type Entry =
  | { type: "exam"; id: string; date: string; has_change: boolean; signs: string[] }
  | { type: "appointment"; id: string; date: string; kind: Kind; done: boolean; note: string | null }
  | { type: "note"; id: string; date: string; text: string };

type Filter = "all" | Entry["type"];
const FILTERS: Filter[] = ["all", "exam", "appointment", "note"];

const card = "rounded-3xl border border-pink-100 bg-white p-5 shadow-sm";
const field =
  "w-full rounded-2xl border border-pink-200 bg-white px-4 text-base outline-none focus:border-pink-400";
const locales: Record<string, string> = { fr: "fr-FR", en: "en-GB", ar: "ar-MA" };

export default function Journal() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const lang = i18n.resolvedLanguage ?? "fr";

  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [error, setError] = useState("");

  // Formulaire : ajout (editingId null) ou modification d'une note existante.
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [noteDate, setNoteDate] = useState(todayIso());
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    api<{ entries: Entry[] }>("/api/journal")
      .then((d) => setEntries(d.entries))
      .catch((e) => setError((e as Error).message));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openForm = (note?: Extract<Entry, { type: "note" }>) => {
    setError("");
    setEditingId(note?.id ?? null);
    setNoteDate(note?.date ?? todayIso());
    setText(note?.text ?? "");
    setFormOpen(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditingId(null);
    setText("");
  };

  const saveNote = async () => {
    if (!text.trim()) return;
    setError("");
    setSaving(true);
    try {
      const path = editingId ? `/api/journal/notes/${editingId}/update` : "/api/journal/notes";
      await api(path, { note_date: noteDate, text });
      closeForm();
      load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const deleteNote = async (id: string) => {
    if (!window.confirm(t("journal.confirmDelete"))) return;
    try {
      await api(`/api/journal/notes/${id}/delete`, {});
      if (editingId === id) closeForm();
      load();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const visible = (entries ?? []).filter((e) => filter === "all" || e.type === filter);

  // Regroupement par mois, dans l'ordre déjà trié par le backend (du plus récent au plus ancien).
  const months: { key: string; label: string; items: Entry[] }[] = [];
  for (const e of visible) {
    const key = e.date.slice(0, 7);
    if (months.at(-1)?.key !== key) {
      const label = parseDate(e.date).toLocaleDateString(locales[lang] ?? "fr-FR", {
        month: "long",
        year: "numeric",
      });
      months.push({ key, label, items: [] });
    }
    months.at(-1)!.items.push(e);
  }

  const renderEntry = (e: Entry) => {
    if (e.type === "exam") {
      return (
        <>
          <Dot className={e.has_change ? "bg-amber-50 text-amber-600" : "bg-emerald-50 text-emerald-600"}>
            {e.has_change ? <AlertCircle size={18} /> : <ClipboardCheck size={18} />}
          </Dot>
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{t("journal.exam")}</p>
            {e.has_change ? (
              <p className="text-sm text-amber-700">
                {t("journal.signsNoted")} {e.signs.map((s) => t(`exam.signs.${s}`)).join(", ")}
              </p>
            ) : (
              <p className="text-sm text-emerald-700">{t("profile.nothingToReport")}</p>
            )}
          </div>
        </>
      );
    }
    if (e.type === "appointment") {
      return (
        <>
          <Dot className="bg-pink-50 text-pink-600">
            <CalendarDays size={18} />
          </Dot>
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{t(`reminders.kinds.${e.kind}`)}</p>
            <p className={`flex items-center gap-1 text-sm ${e.done ? "text-emerald-700" : "text-gray-600"}`}>
              {e.done && <CheckCircle2 size={14} />}
              {t(e.done ? "journal.done" : "journal.planned")}
            </p>
            {e.note && <p className="mt-1 break-words text-sm text-gray-500">{e.note}</p>}
          </div>
        </>
      );
    }
    return (
      <>
        <Dot className="bg-violet-50 text-violet-600">
          <NotebookPen size={18} />
        </Dot>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{t("journal.note")}</p>
          <p className="mt-1 whitespace-pre-wrap break-words text-sm text-gray-700">{e.text}</p>
        </div>
        <div className="flex shrink-0 gap-1">
          <button
            onClick={() => openForm(e)}
            title={t("journal.edit")}
            aria-label={t("journal.edit")}
            className="flex h-9 w-9 items-center justify-center rounded-full text-gray-500 hover:bg-pink-50 hover:text-pink-600"
          >
            <Pencil size={16} />
          </button>
          <button
            onClick={() => deleteNote(e.id)}
            title={t("journal.delete")}
            aria-label={t("journal.delete")}
            className="flex h-9 w-9 items-center justify-center rounded-full text-gray-500 hover:bg-red-50 hover:text-red-600"
          >
            <Trash2 size={16} />
          </button>
        </div>
      </>
    );
  };

  return (
    <main className="px-5 pb-28 pt-4 lg:px-8 lg:pb-10">
      <header className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-pink-100 text-pink-600">
            <BookOpen size={22} />
          </div>
          <div className="leading-tight">
            <h1 className="text-xl font-bold">{t("journal.title")}</h1>
            <p className="text-xs text-gray-500">{t("journal.subtitle")}</p>
          </div>
        </div>
        <LanguageSwitcher />
      </header>

      {error && (
        <p className="mt-4 rounded-xl bg-red-50 p-3 text-center text-sm font-medium text-red-600">{error}</p>
      )}

      {formOpen ? (
        <section className={`${card} mt-5`}>
          <h2 className="font-semibold">{t(editingId ? "journal.editTitle" : "journal.addTitle")}</h2>
          <input
            type="date"
            value={noteDate}
            max={todayIso()}
            onChange={(e) => setNoteDate(e.target.value)}
            aria-label={t("journal.date")}
            className={`${field} mt-3 h-12`}
          />
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={2000}
            rows={4}
            placeholder={t("journal.placeholder")}
            className={`${field} mt-3 py-3`}
          />
          <p className="mt-1 text-xs text-gray-500">{t("journal.private")}</p>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <button
              onClick={closeForm}
              className="h-12 rounded-full border border-gray-200 text-sm font-semibold text-gray-700"
            >
              {t("profile.cancel")}
            </button>
            <Button
              onClick={saveNote}
              disabled={saving || !text.trim() || !noteDate}
              className="h-12 rounded-full bg-gradient-to-r from-pink-500 to-pink-600"
            >
              {t("profile.save")}
            </Button>
          </div>
        </section>
      ) : (
        <Button
          onClick={() => openForm()}
          className="mt-5 h-12 w-full rounded-full bg-gradient-to-r from-pink-500 to-pink-600 lg:w-auto lg:px-8"
        >
          <Plus size={18} className="me-1" /> {t("journal.addNote")}
        </Button>
      )}

      <div className="mt-5 flex gap-2 overflow-x-auto pb-1">
        {FILTERS.map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`shrink-0 rounded-full border px-4 py-1.5 text-sm font-medium ${
              filter === f
                ? "border-pink-600 bg-pink-600 text-white"
                : "border-pink-200 bg-white text-gray-700"
            }`}
          >
            {t(`journal.filters.${f}`)}
          </button>
        ))}
      </div>

      {entries === null ? (
        !error && <p className="mt-8 text-center text-gray-500">{t("reminders.loading")}</p>
      ) : months.length === 0 ? (
        <section className={`${card} mt-5 text-center`}>
          <p className="text-gray-600">{t(filter === "all" ? "journal.empty" : "journal.emptyFilter")}</p>
          {filter === "all" && (
            <button
              onClick={() => navigate("/depistage")}
              className="mt-3 text-sm font-semibold text-pink-600 underline"
            >
              {t("reminders.startExam")}
            </button>
          )}
        </section>
      ) : (
        months.map((m) => (
          <section key={m.key} className="mt-6">
            <h2 className="text-sm font-semibold capitalize text-gray-500">{m.label}</h2>
            <ul className="mt-2 space-y-2">
              {m.items.map((e) => (
                <li key={`${e.type}-${e.id}`} className={`${card} flex items-start gap-3 p-4`}>
                  <time className="w-12 shrink-0 pt-2 text-center text-xs font-semibold text-gray-500">
                    {parseDate(e.date).toLocaleDateString(locales[lang] ?? "fr-FR", { day: "numeric", month: "short" })}
                  </time>
                  {renderEntry(e)}
                </li>
              ))}
            </ul>
          </section>
        ))
      )}

      <BottomNav />
    </main>
  );
}

function Dot({ className, children }: { className: string; children: React.ReactNode }) {
  return (
    <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${className}`}>
      {children}
    </div>
  );
}
