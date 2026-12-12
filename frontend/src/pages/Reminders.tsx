import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  ArrowRight, Bell, CalendarDays, CalendarPlus, Check, Heart, Mail, RotateCcw, Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import BottomNav from "@/components/BottomNav";
import { api } from "@/lib/api";
import {
  KINDS, daysUntil, formatDate, todayIso,
  type Appointment, type Kind, type RemindersOverview,
} from "@/lib/reminders";

const card = "rounded-3xl border border-pink-100 bg-white p-5 shadow-sm";
const field =
  "h-12 w-full rounded-2xl border border-pink-200 bg-white px-4 text-base outline-none focus:border-pink-400";
const statusStyle: Record<string, string> = {
  done: "bg-emerald-50 text-emerald-700",
  upcoming: "bg-pink-50 text-pink-700",
  today: "bg-pink-100 text-pink-700",
  late: "bg-amber-50 text-amber-700",
  off: "bg-gray-50 text-gray-600",
};

export default function Reminders() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const lang = i18n.resolvedLanguage ?? "fr";

  const [data, setData] = useState<RemindersOverview | null>(null);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  const [kind, setKind] = useState<Kind>("mammography");
  const [dueDate, setDueDate] = useState("");
  const [params] = useSearchParams();
  const fromCentre = params.get("centre")?.slice(0, 200) ?? "";
  const [note, setNote] = useState(fromCentre);
  const formRef = useRef<HTMLDivElement>(null);
  const [adding, setAdding] = useState(false);

  const load = useCallback(() => {
    api<RemindersOverview>("/api/reminders")
      .then(setData)
      .catch((e) => setError((e as Error).message));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Arrivée depuis « Prendre rendez-vous » d'un centre : on amène directement au formulaire.
  useEffect(() => {
    if (data && fromCentre) formRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [data, fromCentre]);

  const savePrefs = async (prefs: RemindersOverview["prefs"]) => {
    setError("");
    setSaved(false);
    try {
      await api("/api/reminders/prefs", prefs);
      setSaved(true);
      load();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const addAppointment = async () => {
    if (!dueDate) return;
    setError("");
    setAdding(true);
    try {
      // Une date passée correspond à un rendez-vous déjà fait : on l'enregistre directement comme tel.
      await api("/api/reminders/appointments", {
        kind, due_date: dueDate, note: note || null, done: dueDate < todayIso(),
      });
      setDueDate("");
      setNote("");
      load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setAdding(false);
    }
  };

  const setDone = async (a: Appointment, done: boolean) => {
    try {
      await api(`/api/reminders/appointments/${a.id}/done`, { done });
      load();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const remove = async (a: Appointment) => {
    if (!window.confirm(t("reminders.confirmDelete"))) return;
    try {
      await api(`/api/reminders/appointments/${a.id}/delete`, {});
      load();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const header = (
    <header className="flex items-center justify-between gap-2">
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-pink-100 text-pink-600">
          <Bell size={22} />
        </div>
        <div className="leading-tight">
          <h1 className="text-xl font-bold">{t("reminders.title")}</h1>
          <p className="text-xs text-gray-500">{t("reminders.subtitle")}</p>
        </div>
      </div>
      <LanguageSwitcher />
    </header>
  );

  const exam = data?.self_exam;
  const upcoming = data?.appointments.filter((a) => !a.done) ?? [];
  const past = (data?.appointments.filter((a) => a.done) ?? []).reverse();

  const appointmentRow = (a: Appointment) => {
    const days = daysUntil(a.due_date);
    return (
      <li key={a.id} className="flex items-start gap-3 rounded-2xl border border-pink-100 p-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-pink-50 text-pink-600">
          <CalendarDays size={18} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{t(`reminders.kinds.${a.kind}`)}</p>
          <p className="text-sm text-gray-600">
            {formatDate(a.due_date, lang)}
            {!a.done && (
              <span className={days < 0 ? "text-amber-700" : "text-pink-600"}>
                {" · "}
                {days < 0
                  ? t("reminders.overdue")
                  : days === 0
                    ? t("reminders.today")
                    : t("reminders.inDays", { count: days })}
              </span>
            )}
          </p>
          {a.note && <p className="mt-1 break-words text-sm text-gray-500">{a.note}</p>}
        </div>
        <div className="flex shrink-0 gap-1">
          <button
            onClick={() => setDone(a, !a.done)}
            title={t(a.done ? "reminders.undo" : "reminders.markDone")}
            aria-label={t(a.done ? "reminders.undo" : "reminders.markDone")}
            className="flex h-9 w-9 items-center justify-center rounded-full text-emerald-700 hover:bg-emerald-50"
          >
            {a.done ? <RotateCcw size={16} /> : <Check size={18} />}
          </button>
          <button
            onClick={() => remove(a)}
            title={t("reminders.delete")}
            aria-label={t("reminders.delete")}
            className="flex h-9 w-9 items-center justify-center rounded-full text-gray-500 hover:bg-red-50 hover:text-red-600"
          >
            <Trash2 size={16} />
          </button>
        </div>
      </li>
    );
  };

  return (
    <main className="px-5 pb-28 pt-4 lg:px-8 lg:pb-10">
      {header}

      {error && (
        <p className="mt-4 rounded-xl bg-red-50 p-3 text-center text-sm font-medium text-red-600">{error}</p>
      )}

      {!data ? (
        !error && <p className="mt-8 text-center text-gray-500">{t("reminders.loading")}</p>
      ) : (
        <div className="mt-5 space-y-4 lg:grid lg:grid-cols-2 lg:gap-4 lg:space-y-0">
          <section className={card}>
            <div className="flex items-center gap-2">
              <Heart size={18} className="text-pink-600" />
              <h2 className="font-semibold">{t("reminders.ritualTitle")}</h2>
            </div>

            <p className={`mt-3 rounded-xl p-3 text-sm font-medium ${statusStyle[exam!.status]}`}>
              {t(`reminders.status.${exam!.status}`, {
                date: exam!.next_date ? formatDate(exam!.next_date, lang) : "",
              })}
            </p>
            {exam!.last_date && (
              <p className="mt-2 text-sm text-gray-600">
                {t("reminders.lastExam", { date: formatDate(exam!.last_date, lang) })}
              </p>
            )}

            <label className="mt-4 block text-sm font-medium">{t("reminders.dayLabel")}</label>
            <select
              value={data.prefs.self_exam_day ?? ""}
              onChange={(e) =>
                savePrefs({
                  ...data.prefs,
                  self_exam_day: e.target.value ? Number(e.target.value) : null,
                })
              }
              className={`${field} mt-2`}
            >
              <option value="">{t("reminders.dayOff")}</option>
              {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => (
                <option key={d} value={d}>
                  {t("reminders.dayOption", { day: d })}
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-gray-500">{t("reminders.dayHint")}</p>

            {exam!.status !== "done" && (
              <Button
                onClick={() => navigate("/depistage")}
                className="mt-4 h-12 w-full justify-between rounded-full bg-gradient-to-r from-pink-500 to-pink-600 px-6"
              >
                {t("reminders.startExam")}
                <ArrowRight className="rtl:rotate-180" size={18} />
              </Button>
            )}
          </section>

          <section className={card}>
            <div className="flex items-center gap-2">
              <Mail size={18} className="text-pink-600" />
              <h2 className="font-semibold">{t("reminders.emailTitle")}</h2>
            </div>
            <label className="mt-3 flex cursor-pointer items-start gap-3 text-sm text-gray-700">
              <Checkbox
                checked={data.prefs.email_opt_in}
                onCheckedChange={() =>
                  savePrefs({ ...data.prefs, email_opt_in: !data.prefs.email_opt_in })
                }
                className="mt-0.5 data-[state=checked]:border-pink-600 data-[state=checked]:bg-pink-600 data-[checked]:border-pink-600 data-[checked]:bg-pink-600"
              />
              {t("reminders.emailOptIn")}
            </label>
            <p className="mt-2 text-xs text-gray-500">{t("reminders.emailHint")}</p>
            {saved && <p className="mt-3 text-sm font-medium text-emerald-700">{t("reminders.saved")}</p>}
          </section>

          <section className={`${card} lg:col-span-2`}>
            <div className="flex items-center gap-2">
              <CalendarDays size={18} className="text-pink-600" />
              <h2 className="font-semibold">{t("reminders.appointmentsTitle")}</h2>
            </div>

            {upcoming.length === 0 ? (
              <p className="mt-3 text-sm text-gray-600">{t("reminders.noAppointments")}</p>
            ) : (
              <ul className="mt-3 space-y-2">{upcoming.map(appointmentRow)}</ul>
            )}

            <div
              ref={formRef}
              className={`mt-5 rounded-2xl bg-pink-50 p-4 ${fromCentre ? "ring-2 ring-pink-400" : ""}`}
            >
              <p className="flex items-center gap-2 text-sm font-semibold">
                <CalendarPlus size={16} className="text-pink-600" /> {t("reminders.addTitle")}
              </p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <select value={kind} onChange={(e) => setKind(e.target.value as Kind)} className={field}>
                  {KINDS.map((k) => (
                    <option key={k} value={k}>{t(`reminders.kinds.${k}`)}</option>
                  ))}
                </select>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  aria-label={t("reminders.date")}
                  className={field}
                />
              </div>
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={200}
                placeholder={t("reminders.notePlaceholder")}
                className={`${field} mt-3`}
              />
              <Button
                onClick={addAppointment}
                disabled={adding || !dueDate}
                className="mt-3 h-12 w-full rounded-full bg-gradient-to-r from-pink-500 to-pink-600"
              >
                {t("reminders.add")}
              </Button>
              <p className="mt-2 text-xs text-gray-500">{t("reminders.addHint")}</p>
            </div>

            {past.length > 0 && (
              <>
                <h3 className="mt-5 text-sm font-semibold text-gray-700">{t("reminders.history")}</h3>
                <ul className="mt-2 space-y-2 opacity-80">{past.map(appointmentRow)}</ul>
              </>
            )}
          </section>
        </div>
      )}

      <BottomNav />
    </main>
  );
}
