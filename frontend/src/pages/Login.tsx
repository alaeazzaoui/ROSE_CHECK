import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  ShieldCheck, Mail, Lock, Eye, EyeOff, ArrowRight,
  ShieldPlus, SlidersHorizontal, ChevronDown,
} from "lucide-react";
import Logo from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { api } from "@/lib/api";
import { clearToken, safeNext } from "@/lib/session";

export default function Login() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [remember, setRemember] = useState(true);
  const [showAlerts, setShowAlerts] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [resendState, setResendState] = useState<"idle" | "sending" | "sent">("idle");

  // Lien de validation expiré : on en renvoie un nouveau à l'e-mail saisi dans le formulaire.
  const resendLink = async () => {
    setError("");
    setResendState("sending");
    try {
      await api("/api/auth/resend", { email });
      setResendState("sent");
    } catch (e) {
      setError((e as Error).message);
      setResendState("idle");
    }
  };

  const submit = async () => {
    setError("");
    setLoading(true);
    try {
      clearToken();
      const data = await api<{ access_token: string }>("/api/auth/login", { email, password });
      (remember ? localStorage : sessionStorage).setItem("token", data.access_token);
      navigate(safeNext(params.get("next")), { replace: true });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const inputClass =
    "h-14 w-full rounded-2xl border border-pink-200 bg-white ps-12 pe-12 text-base outline-none focus:border-pink-400";

  return (
    <main className="pb-10">
      <header className="flex items-center justify-between border-b border-pink-100 bg-white px-5 py-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-pink-100 text-pink-600">
            <Logo size={28} />
          </div>
          <span className="text-lg font-bold">RoseCheck</span>
        </div>
        <LanguageSwitcher />
      </header>

      <div className="px-5">
        <div className="mx-auto mt-4 flex w-fit items-center gap-2 rounded-full border border-pink-200 bg-pink-50 px-4 py-1.5 text-xs font-medium text-pink-600">
          <ShieldCheck size={14} /> {t("login.badge")}
        </div>

        <div className="relative mt-6 h-96 overflow-hidden rounded-3xl lg:hidden">
          <img src="/images/3.png" alt="" className="h-full w-full object-cover object-center" />
          <div className="absolute inset-x-0 bottom-0 h-25 bg-gradient-to-b from-transparent to-white" />
        </div>

        <section className="relative -mt-10 lg:mt-6 rounded-3xl border border-pink-200 bg-white p-6 shadow-sm">
          <h1 className="text-center text-2xl font-bold">
            {t("login.title1")} <span className="text-pink-500">{t("login.title2")}</span>{" "}
            {t("login.title3")}
          </h1>
          <p className="mt-2 text-center text-gray-600">{t("login.subtitle")}</p>

          {params.get("verified") === "1" && (
            <p className="mt-4 rounded-xl bg-emerald-50 p-3 text-center text-sm font-medium text-emerald-700">
              {t("login.verified")}
            </p>
          )}
          {params.get("expired") === "1" && (
            <p className="mt-4 rounded-xl bg-amber-50 p-3 text-center text-sm font-medium text-amber-800">
              {t("errors.session_expired")}
            </p>
          )}
          {params.get("deleted") === "1" && (
            <p className="mt-4 rounded-xl bg-emerald-50 p-3 text-center text-sm font-medium text-emerald-700">
              {t("login.deleted")}
            </p>
          )}
          {params.get("verify_error") === "1" && (
            <div className="mt-4 rounded-xl bg-amber-50 p-3 text-center text-sm text-amber-800">
              <p className="font-medium">{t("login.verifyError")}</p>
              {resendState === "sent" ? (
                <p className="mt-2 font-medium text-emerald-700">{t("login.resendSent")}</p>
              ) : (
                <button
                  type="button"
                  onClick={resendLink}
                  disabled={!email || resendState === "sending"}
                  className="mt-2 font-semibold text-pink-600 underline disabled:text-gray-400 disabled:no-underline"
                >
                  {t("login.resend")}
                </button>
              )}
            </div>
          )}

          <div className="mt-6 flex items-center justify-between text-sm">
            <label className="font-medium">{t("login.email")}</label>
            <span className="flex items-center gap-1 text-xs text-emerald-700">
              <Lock size={12} /> {t("login.private")}
            </span>
          </div>
          <div className="relative mt-2">
            <Mail className="absolute start-4 top-1/2 -translate-y-1/2 text-gray-500" size={20} />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="amina.bennani@exemple.ma"
              className={inputClass}
            />
          </div>

          <label className="mt-4 block text-sm font-medium">{t("login.password")}</label>
          <div className="relative mt-2">
            <Lock className="absolute start-4 top-1/2 -translate-y-1/2 text-gray-500" size={20} />
            <input
              type={showPw ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && submit()}
              className={inputClass}
            />
            <button
              type="button"
              onClick={() => setShowPw((v) => !v)}
              className="absolute end-4 top-1/2 -translate-y-1/2 text-gray-500"
            >
              {showPw ? <EyeOff size={20} /> : <Eye size={20} />}
            </button>
          </div>

          <div className="mt-4 flex items-center justify-between text-sm">
            <label className="flex cursor-pointer items-center gap-2 text-gray-700">
              <Checkbox
                checked={remember}
                onCheckedChange={() => setRemember((v) => !v)}
                className="data-[state=checked]:border-pink-600 data-[state=checked]:bg-pink-600 data-[checked]:border-pink-600 data-[checked]:bg-pink-600"
              />
              {t("login.remember")}
            </label>
            <button
              type="button"
              onClick={() => navigate("/mot-de-passe-oublie")}
              className="font-medium text-pink-500"
            >
              {t("login.forgot")}
            </button>
          </div>

          {error && <p className="mt-4 text-center text-sm font-medium text-red-600">{error}</p>}

          <Button
            onClick={submit}
            disabled={loading}
            className="mt-5 h-14 w-full rounded-full bg-gradient-to-r from-pink-500 to-pink-600 text-base shadow-lg shadow-pink-200"
          >
            {t("login.submit")}
            <ArrowRight className="ms-2 rtl:rotate-180" size={18} />
          </Button>

          <div className="my-4 flex items-center gap-3 text-sm text-gray-600">
            <span className="h-px flex-1 bg-pink-200" />
            {t("login.or")}
            <span className="h-px flex-1 bg-pink-200" />
          </div>

          <button
            onClick={() => navigate("/depistage")}
            className="w-full rounded-full border border-pink-500 py-2.5 text-center"
          >
            <span className="block text-lg font-semibold text-pink-500">{t("login.guest")}</span>
            <span className="block text-xs text-gray-600">{t("login.guestSub")}</span>
          </button>

          <p className="mt-5 text-center text-gray-600">
            {t("login.noAccount")}{" "}
            <button onClick={() => navigate("/auth")} className="font-semibold text-pink-500">
              {t("login.create")}
            </button>
          </p>

          <div className="mt-5 flex items-center gap-3 rounded-2xl border border-pink-200 bg-pink-50 p-3 text-sm">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-emerald-600">
              <ShieldPlus size={20} />
            </div>
            {t("login.secure")}
          </div>
        </section>

        <section className="mt-5 rounded-3xl border border-pink-200 bg-white p-4 shadow-sm">
          <button
            onClick={() => setShowAlerts((v) => !v)}
            className="flex w-full items-center gap-3"
          >
            <SlidersHorizontal size={20} className="text-pink-500" />
            <span className="flex-1 text-start font-semibold">{t("login.alerts")}</span>
            <span className="flex items-center gap-1 text-sm font-medium text-pink-500">
              {t(showAlerts ? "login.hide" : "login.show")}
              <ChevronDown size={16} className={showAlerts ? "rotate-180" : ""} />
            </span>
          </button>
          {showAlerts && (
            <ul className="mt-3 space-y-2 text-sm text-gray-600">
              {["alert1", "alert2", "alert3"].map((k) => (
                <li key={k} className="rounded-xl bg-pink-50 p-3">{t(`login.${k}`)}</li>
              ))}
            </ul>
          )}
        </section>

        <p className="mt-6 text-center text-sm text-gray-700">{t("login.disclaimer")}</p>
        <p className="mt-4 text-center text-xs text-gray-500">{t("login.footer")}</p>
      </div>
    </main>
  );
}