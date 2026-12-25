import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  Heart, Sparkles, CalendarDays, ArrowRight, CheckCircle2,
  MessageSquare, MapPin, Navigation, User, UserRound, ShieldCheck,
} from "lucide-react";
import Logo from "@/components/Logo";
import { Button } from "@/components/ui/button";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import BottomNav from "@/components/BottomNav";
import Signature from "@/components/Signature";
import { api } from "@/lib/api";
import { formatDate, monthsSince, type RemindersOverview } from "@/lib/reminders";

const card = "rounded-3xl border border-pink-100 bg-white shadow-sm";
const accent = "border-s-4 border-s-pink-600";

export default function Home() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const lang = i18n.resolvedLanguage ?? "fr";
  const [avatar, setAvatar] = useState<string | null>(null);
  const [firstName, setFirstName] = useState<string | null>(null);
  const [rem, setRem] = useState<RemindersOverview | null>(null);

  useEffect(() => {
    api<{ avatar: string | null; first_name: string | null }>("/api/auth/me")
      .then((me) => {
        setAvatar(me.avatar);
        setFirstName(me.first_name);
      })
      .catch(() => setAvatar(null));
    api<RemindersOverview>("/api/reminders")
      .then(setRem)
      .catch(() => setRem(null));
  }, []);

  const exam = rem?.self_exam;
  const lastMammo = rem?.appointments
    .filter((a) => a.kind === "mammography" && a.done)
    .map((a) => a.due_date)
    .sort()
    .at(-1);
  const year = new Date().getFullYear();

  const profileButton = (
    <button
      onClick={() => navigate("/profil")}
      aria-label={t("profile.title")}
      className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-pink-500 to-pink-600 text-white shadow-md shadow-pink-200"
    >
      {avatar ? (
        <img src={avatar} alt={t("profile.title")} className="h-full w-full object-cover" />
      ) : (
        <UserRound size={20} />
      )}
    </button>
  );

  return (
    <main className="px-5 pb-28 pt-4 lg:px-8 lg:pb-10 lg:pt-4">
      <header className="flex items-center justify-between gap-2 lg:hidden">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-pink-100 text-pink-600">
            <Logo size={28} />
          </div>
          <div className="leading-tight">
            <p className="font-bold">{t("home.brand")}</p>
            <p className="text-xs text-gray-500">{t("home.brandSub")}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <LanguageSwitcher />
          {profileButton}
        </div>
      </header>

      <div className="mt-4 flex items-center gap-3 lg:mt-0 lg:justify-between">
        <div className="flex flex-1 items-center justify-center gap-2 rounded-full border border-pink-200 bg-pink-50 px-4 py-2 text-sm font-medium text-pink-600 lg:flex-none">
          <Sparkles size={16} /> {t("home.badge")}
        </div>
        <div className="hidden items-center gap-2 lg:flex">
          <LanguageSwitcher />
          {profileButton}
        </div>
      </div>

      <h1 className="mt-5 text-2xl font-bold text-gray-900 lg:mt-4 lg:text-3xl">
        {t("home.hello")}
        {firstName && <> <span className="text-pink-600">{firstName}</span></>} 👋
      </h1>
      <p className="mt-2 text-gray-600">{t("home.intro")}</p>

      <section className={`${card} mt-5 overflow-hidden lg:grid lg:grid-cols-5`}>
        <div className="relative h-52 bg-white lg:col-span-3 lg:h-full lg:min-h-80">
          <img
            src="/images/9.png"
            alt="RoseCheck"
            className="h-full w-full object-cover object-center lg:absolute lg:inset-0"
          />
          <span className="absolute start-4 top-2 flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-sm font-semibold text-pink-600 shadow">
            <Heart size={14} /> {t("home.tag")}
          </span>
        </div>
        <div className="p-5 lg:col-span-2 lg:flex lg:flex-col lg:justify-center">
          <div className="flex items-start gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-pink-50 text-pink-600">
              <CalendarDays size={22} />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-pink-600">{t("home.ritual")}</p>
              <p className="font-semibold">
                {t(`reminders.status.${exam?.status ?? "off"}`, {
                  date: exam?.next_date ? formatDate(exam.next_date, lang) : "",
                })}
              </p>
              <button
                onClick={() => navigate("/rappels")}
                className="text-sm font-medium text-pink-600"
              >
                {t("home.manageReminders")}
              </button>
            </div>
          </div>
          <Button
            onClick={() => navigate("/depistage")}
            className="mt-4 h-auto min-h-14 w-full justify-between gap-3 whitespace-normal rounded-full bg-gradient-to-r from-pink-500 to-pink-600 px-6 py-3 text-start text-base leading-snug shadow-lg shadow-pink-200 lg:text-sm"
          >
            <span>{t("home.start")}</span>
            <ArrowRight className="shrink-0 rtl:rotate-180" size={18} />
          </Button>
        </div>
      </section>

      <div className="mt-6 flex items-center justify-between text-sm">
        <h2 className="font-semibold">{t("home.landmarks")}</h2>
        <span className="text-gray-500">{year}</span>
      </div>
      <section className="mt-3 grid grid-cols-2 gap-3 lg:gap-4">
        <article className={`${card} p-4`}>
          <div className="flex items-start justify-between gap-2">
            <p className="text-sm text-gray-700">{t("home.follow")}</p>
            {exam?.status === "done" && (
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                {t("home.upToDate")}
              </span>
            )}
          </div>
          <p className="mt-2 font-bold">{t("home.ritualsCount", { count: exam?.count_this_year ?? 0 })}</p>
          <p className="text-sm text-gray-600">{t("home.ritualsYear", { year })}</p>
          {exam?.status === "done" && (
            <p className="mt-3 flex items-center gap-1.5 text-sm font-semibold text-emerald-700">
              <CheckCircle2 size={16} /> {t("home.doneThisMonth")}
            </p>
          )}
        </article>
        <article className={`${card} p-4`}>
          <div className="flex items-start justify-between gap-2">
            <p className="text-sm text-gray-700">{t("home.screening")}</p>
            <span className="mt-1 h-2.5 w-2.5 rounded-full bg-amber-400" />
          </div>
          {lastMammo ? (
            <>
              <p className="mt-2 font-bold text-pink-600">
                {t("home.monthsAgo", { count: monthsSince(lastMammo) })}
              </p>
              <p className="text-sm text-gray-600">{t("home.monthsSub")}</p>
            </>
          ) : (
            <>
              <p className="mt-2 font-bold text-pink-600">{t("home.noMammo")}</p>
              <button
                onClick={() => navigate("/rappels")}
                className="text-start text-sm font-medium text-pink-600 underline"
              >
                {t("home.addMammo")}
              </button>
            </>
          )}
          <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-2 text-[11px] text-amber-700">
            {t("home.advice")}
          </p>
        </article>
      </section>

      <h2 className="mt-6 text-sm font-semibold">{t("home.support")}</h2>
      <section className="mt-3 space-y-4 lg:grid lg:grid-cols-2 lg:gap-4 lg:space-y-0">
        <article className={`${card} ${accent} flex flex-col justify-between p-5`}>
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-pink-50 text-pink-600">
              <MessageSquare size={20} />
            </div>
            <div>
              <p className="flex items-center gap-2 font-semibold">
                {t("home.aiTitle")} <span className="h-2 w-2 rounded-full bg-emerald-500" />
              </p>
              <p className="mt-2 text-gray-600">{t("home.aiText")}</p>
            </div>
          </div>
          <div className="mt-4 flex justify-end">
            <button
              onClick={() => navigate("/chat")}
              className="flex items-center gap-2 rounded-full border border-pink-500 px-5 py-2 text-sm font-semibold text-pink-600"
            >
              <MessageSquare size={16} /> {t("home.aiBtn")}
            </button>
          </div>
        </article>

        <article className={`${card} ${accent} flex flex-col justify-between p-5`}>
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-pink-50 text-pink-600">
              <MapPin size={20} />
            </div>
            <div>
              <p className="font-semibold">{t("home.centersTitle")}</p>
              <p className="mt-2 text-gray-600">{t("home.centersText")}</p>
            </div>
          </div>
          <div className="mt-4 flex justify-end">
            <button
              onClick={() => navigate("/centres")}
              className="flex items-center gap-2 rounded-full border border-pink-500 px-5 py-2 text-sm font-semibold text-pink-600"
            >
              <Navigation size={16} /> {t("home.centersBtn")}
            </button>
          </div>
        </article>

        <article className={`${card} ${accent} p-5`}>
          <p className="text-sm font-bold uppercase tracking-wide text-pink-600">{t("home.networkTitle")}</p>
          <div className="mt-3 flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-pink-50 text-pink-600">
              <Heart size={20} />
            </div>
            <p className="text-gray-700">{t("home.quote")}</p>
          </div>
        </article>

        <article className={`${card} ${accent} p-5`}>
          <p className="text-sm font-bold uppercase tracking-wide text-pink-600">{t("home.didYouKnow")}</p>
          <div className="mt-3 flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-pink-50 text-pink-600">
              <User size={20} />
            </div>
            <p
              className="text-gray-700 [&_b]:text-pink-600"
              dangerouslySetInnerHTML={{ __html: t("home.fact") }}
            />
          </div>
        </article>
      </section>

      <p className="mt-8 text-center text-sm text-gray-600">{t("home.disclaimer")}</p>
      <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-gray-500">
        <ShieldCheck size={12} /> {t("home.footer")}
      </p>
      <Signature className="mt-2" />

      <BottomNav />
    </main>
  );
}