import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Bus, CalendarDays, ChevronDown, Clock, CornerUpRight } from "lucide-react";
import { api } from "@/lib/api";
import { parseDate } from "@/lib/reminders";

type Passage = {
  id: string;
  city: string;
  place: string;
  start_date: string;
  end_date: string;
  opening_hours: string | null;
  campaign: string | null;
  walk_in: boolean;
  is_demo: boolean;
};

const locales: Record<string, string> = { fr: "fr-FR", en: "en-GB", ar: "ar-MA" };

function dateRange(p: Passage, lang: string): string {
  const fmt = new Intl.DateTimeFormat(locales[lang] ?? "fr-FR", { day: "numeric", month: "short" });
  const start = parseDate(p.start_date);
  return p.start_date === p.end_date ? fmt.format(start) : fmt.formatRange(start, parseDate(p.end_date));
}

function directions(p: Passage): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${p.place.replace(/\s*\(démo\)/, "")} ${p.city}`)}`;
}

export default function MobileUnitsCard() {
  const { t, i18n } = useTranslation();
  const lang = i18n.resolvedLanguage ?? "fr";
  const [passages, setPassages] = useState<Passage[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    api<Passage[]>("/api/centres/mobile-units")
      .then(setPassages)
      .catch(() => setFailed(true));
  }, []);

  const next = passages?.[0];
  const ongoing = next && parseDate(next.start_date) <= new Date();

  const demoBadge = (p: Passage) =>
    p.is_demo && (
      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
        {t("centres.demo")}
      </span>
    );

  return (
    <section className="mt-5 rounded-3xl border border-emerald-200 bg-emerald-50 p-4 lg:mt-0">
      <div className="flex gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-emerald-600">
          <Bus size={20} />
        </div>
        <div className="min-w-0 flex-1">
          {next && (
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-emerald-700">
              {next.walk_in && <span className="rounded-full bg-white px-2.5 py-1">{t("centres.noAppt")}</span>}
              {next.campaign}
              {demoBadge(next)}
            </div>
          )}
          <h3 className="mt-1 font-bold">{t("centres.unit")}</h3>

          {failed ? (
            <p className="text-sm text-gray-600">{t("errors.server_error")}</p>
          ) : passages === null ? (
            <p className="text-sm text-gray-500">…</p>
          ) : next ? (
            <p className="text-sm text-gray-700">
              <span className="font-semibold">{t(ongoing ? "centres.nowAt" : "centres.nextAt")}</span>{" "}
              {next.city}, {next.place} · <bdi>{dateRange(next, lang)}</bdi>
            </p>
          ) : (
            <p className="text-sm text-gray-600">{t("centres.noPassage")}</p>
          )}
        </div>
      </div>

      {passages && passages.length > 0 && (
        <>
          <button
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-full border border-emerald-500 bg-white py-2.5 text-sm font-semibold text-emerald-700"
          >
            <CalendarDays size={16} /> {t(open ? "centres.calendarHide" : "centres.calendar")}
            <ChevronDown size={16} className={open ? "rotate-180" : ""} />
          </button>

          {open && (
            <ul className="mt-3 space-y-2">
              {passages.map((p) => (
                <li key={p.id} className="flex items-start gap-3 rounded-2xl bg-white p-3">
                  <bdi className="w-20 shrink-0 text-sm font-bold text-emerald-700">{dateRange(p, lang)}</bdi>
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 font-semibold">
                      {p.city} {demoBadge(p)}
                    </p>
                    <p className="text-sm text-gray-600">{p.place}</p>
                    {p.opening_hours && (
                      <p className="mt-1 flex items-center gap-1 text-xs text-gray-500">
                        <Clock size={12} /> {p.opening_hours}
                      </p>
                    )}
                  </div>
                  <a
                    href={directions(p)}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={t("centres.directions")}
                    title={t("centres.directions")}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-emerald-200 text-emerald-700"
                  >
                    <CornerUpRight size={16} className="rtl:-scale-x-100" />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
