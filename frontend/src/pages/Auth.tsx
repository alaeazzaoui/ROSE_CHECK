import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  ShieldCheck, Mail, Lock, Eye, EyeOff, CheckCircle2, ArrowRight,
  MailCheck, UserRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { api } from "@/lib/api";

const ages = ["age0", "age1", "age2", "age3"];
const ageBands = ["lt45", "45_49", "50_54", "55plus"];

export default function Auth() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  // Choix fait sur la page d'accueil. Arrivée ici par un autre chemin : pas de consentement, donc pas de rappels.
  const remindersOptIn = (useLocation().state as { reminders?: boolean } | null)?.reminders === true;

  const [firstName, setFirstName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [age, setAge] = useState(2); // 50-54 ans par défaut, comme avant
  const [sent, setSent] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!sent || seconds <= 0) return;
    const id = setTimeout(() => setSeconds((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [sent, seconds]);

  const submit = async () => {
    setError("");
    setLoading(true);
    try {
      const lang = i18n.language.slice(0, 2);
      await api("/api/auth/register", {
        first_name: firstName.trim() || null,
        email,
        password,
        age_band: ageBands[age],
        language: ["fr", "ar", "en"].includes(lang) ? lang : "fr",
        reminders_opt_in: remindersOptIn,
      });
      setSent(true);
      setSeconds(45);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const resend = async () => {
    setError("");
    try {
      await api("/api/auth/resend", { email });
      setSeconds(45);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const inputClass =
    "h-12 w-full rounded-xl border border-pink-100 bg-pink-50/40 ps-11 pe-11 text-sm outline-none focus:border-pink-400";

  return (
    <main className="px-5 pb-10 pt-5">
      <header className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 rounded-full bg-white px-3 py-2 text-xs font-medium text-pink-700 shadow-sm">
          <ShieldCheck size={16} />
          <span className="max-w-[140px] leading-tight">{t("auth.space")}</span>
        </div>
        <LanguageSwitcher />
      </header>

      <div className="relative mt-6 h-86 overflow-hidden rounded-3xl lg:hidden">
        <img src="/images/4.png" alt="" className="h-full w-full object-cover object-center" />
        <div className="absolute inset-x-0 bottom-0 h-25 bg-gradient-to-b from-transparent to-white" />
      </div>

      <h1 className="mt-6 text-3xl font-bold leading-tight">
        {t("auth.title1")} <span className="text-pink-600">{t("auth.title2")}</span>
      </h1>
      <p className="mt-3 text-gray-600">{t("auth.subtitle")}</p>

      <div className="mt-6 flex rounded-full bg-white/70 p-1.5 shadow-sm">
        <button className="h-11 flex-1 rounded-full bg-white text-sm font-semibold text-pink-600 shadow">
          {t("auth.tabSignup")}
        </button>
        <button
          onClick={() => navigate("/login")}
          className="h-11 flex-1 rounded-full text-sm font-semibold text-gray-500"
        >
          {t("auth.tabLogin")}
        </button>
      </div>

      <section className="mt-5 rounded-3xl bg-white p-5 shadow-sm">
        <label htmlFor="first-name" className="block text-sm font-medium text-gray-700">
          {t("auth.firstName")} <span className="font-normal text-gray-400">{t("auth.optional")}</span>
        </label>
        <div className="relative mt-2 mb-4">
          <UserRound className="absolute start-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
          <input
            id="first-name"
            type="text"
            autoComplete="given-name"
            maxLength={50}
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            placeholder={t("auth.firstNamePlaceholder")}
            className={inputClass}
          />
        </div>

        <div className="flex items-center justify-between text-sm">
          <label className="font-medium text-gray-700">{t("auth.email")}</label>
          <span className="flex items-center gap-1 text-xs font-medium text-emerald-700">
            <Lock size={12} /> {t("auth.private")}
          </span>
        </div>
        <div className="relative mt-2">
          <Mail className="absolute start-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="amina.bennani@exemple.ma"
            className={inputClass}
          />
        </div>

        <label className="mt-4 block text-sm font-medium text-gray-700">{t("auth.password")}</label>
        <div className="relative mt-2">
          <Lock className="absolute start-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
          <input
            type={showPw ? "text" : "password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={inputClass}
          />
          <button
            type="button"
            onClick={() => setShowPw((v) => !v)}
            className="absolute end-4 top-1/2 -translate-y-1/2 text-gray-400"
          >
            {showPw ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>

        <p className="mt-2 flex items-center gap-1.5 text-xs text-gray-600">
          <CheckCircle2 size={14} className="text-emerald-600" /> {t("auth.pwHint")}
        </p>

        <div className="mt-5 flex items-center justify-between text-sm">
          <span className="font-medium text-gray-700">{t("auth.age")}</span>
          <span className="text-xs font-semibold text-pink-600">{t("auth.protocol")}</span>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {ages.map((k, i) => (
            <button
              key={k}
              onClick={() => setAge(i)}
              className={`h-11 rounded-xl border text-sm font-medium transition ${
                age === i
                  ? "border-pink-500 bg-pink-500 text-white shadow"
                  : "border-pink-100 bg-pink-50/40 text-gray-600"
              }`}
            >
              {t(`auth.${k}`)}
            </button>
          ))}
        </div>

        <div className="mt-5 flex gap-3 rounded-2xl border border-pink-100 bg-pink-50/50 p-4">
          <ShieldCheck className="shrink-0 text-emerald-600" size={20} />
          <p className="text-xs text-gray-600">{t("auth.cndp")}</p>
        </div>

        {error && <p className="mt-4 text-sm font-medium text-red-600">{error}</p>}

        <Button
          onClick={submit}
          disabled={loading}
          className="mt-5 h-14 w-full rounded-full bg-gradient-to-r from-pink-500 to-pink-600 text-base shadow-lg shadow-pink-200"
        >
          {t("auth.submitSignup")}
          <ArrowRight className="ms-2 rtl:rotate-180" size={18} />
        </Button>

      </section>

      {sent && (
        <section className="mt-5 rounded-3xl bg-white p-5 shadow-sm">
          <div className="flex items-start gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-pink-50 text-pink-600">
              <MailCheck size={22} />
            </div>
            <h2 className="flex-1 font-semibold">{t("auth.checkTitle")}</h2>
            <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
              {t("auth.sent")}
            </span>
          </div>
          <p className="mt-3 text-sm text-gray-600">
            {t("auth.checkBefore")} <b className="text-gray-900">{email}</b> {t("auth.checkAfter")}
          </p>
          <div className="mt-4 flex items-center justify-between gap-2">
            <button
              disabled={seconds > 0}
              onClick={resend}
              className="rounded-full border border-pink-200 px-4 py-2 text-sm font-semibold text-pink-600 disabled:opacity-60"
            >
              {seconds > 0 ? t("auth.resend", { s: seconds }) : t("auth.resendNow")}
            </button>
            <button onClick={() => setSent(false)} className="text-sm text-gray-500">
              {t("auth.edit")}
            </button>
          </div>
        </section>
      )}

      <p className="mt-6 text-center text-sm text-gray-600">
        {t("auth.hasAccount")}{" "}
        <button onClick={() => navigate("/login")} className="font-semibold text-pink-600">
          {t("auth.tabLogin")}
        </button>
      </p>
      <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-gray-500">
        <Lock size={12} /> {t("auth.footer")}
      </p>
    </main>
  );
}