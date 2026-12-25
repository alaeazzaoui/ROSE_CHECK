import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowLeft, Eye, EyeOff, Lock, Mail } from "lucide-react";
import Logo from "@/components/Logo";
import { Button } from "@/components/ui/button";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { api } from "@/lib/api";

export default function ResetPassword() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const token = params.get("token");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  const requestLink = async () => {
    setError("");
    setLoading(true);
    try {
      await api("/api/auth/forgot", { email });
      setDone(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const savePassword = async () => {
    setError("");
    if (password.length < 8) return setError(t("reset.tooShort"));
    if (password !== confirm) return setError(t("reset.mismatch"));
    setLoading(true);
    try {
      await api("/api/auth/reset", { token, new_password: password });
      setDone(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const inputClass =
    "h-14 w-full rounded-2xl border border-pink-200 bg-white ps-12 pe-12 text-base outline-none focus:border-pink-400";

  const pwInput = (value: string, set: (v: string) => void, onEnter?: () => void) => (
    <div className="relative mt-2">
      <Lock className="absolute start-4 top-1/2 -translate-y-1/2 text-gray-500" size={20} />
      <input
        type={showPw ? "text" : "password"}
        value={value}
        onChange={(e) => set(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && onEnter?.()}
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
  );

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
        <button
          onClick={() => navigate("/login")}
          className="mt-4 flex items-center gap-2 text-sm font-medium text-pink-500"
        >
          <ArrowLeft size={16} className="rtl:rotate-180" /> {t("reset.back")}
        </button>

        <section className="mt-4 rounded-3xl border border-pink-200 bg-white p-6 shadow-sm">
          <h1 className="text-center text-2xl font-bold">
            {t(token ? "reset.newTitle" : "reset.title")}
          </h1>
          <p className="mt-2 text-center text-gray-600">
            {t(token ? "reset.newSubtitle" : "reset.subtitle")}
          </p>

          {done ? (
            <>
              <p className="mt-6 rounded-xl bg-emerald-50 p-3 text-center text-sm font-medium text-emerald-700">
                {t(token ? "reset.saved" : "reset.sent")}
              </p>
              <Button
                onClick={() => navigate("/login")}
                className="mt-5 h-14 w-full rounded-full bg-gradient-to-r from-pink-500 to-pink-600 text-base shadow-lg shadow-pink-200"
              >
                {t("reset.toLogin")}
              </Button>
            </>
          ) : token ? (
            <>
              <label className="mt-6 block text-sm font-medium">{t("reset.newPassword")}</label>
              {pwInput(password, setPassword)}
              <label className="mt-4 block text-sm font-medium">{t("reset.confirm")}</label>
              {pwInput(confirm, setConfirm, savePassword)}

              {error && <p className="mt-4 text-center text-sm font-medium text-red-600">{error}</p>}

              <Button
                onClick={savePassword}
                disabled={loading}
                className="mt-5 h-14 w-full rounded-full bg-gradient-to-r from-pink-500 to-pink-600 text-base shadow-lg shadow-pink-200"
              >
                {t("reset.save")}
              </Button>
            </>
          ) : (
            <>
              <label className="mt-6 block text-sm font-medium">{t("login.email")}</label>
              <div className="relative mt-2">
                <Mail className="absolute start-4 top-1/2 -translate-y-1/2 text-gray-500" size={20} />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && requestLink()}
                  placeholder="amina.bennani@exemple.ma"
                  className={inputClass}
                />
              </div>

              {error && <p className="mt-4 text-center text-sm font-medium text-red-600">{error}</p>}

              <Button
                onClick={requestLink}
                disabled={loading || !email}
                className="mt-5 h-14 w-full rounded-full bg-gradient-to-r from-pink-500 to-pink-600 text-base shadow-lg shadow-pink-200"
              >
                {t("reset.send")}
              </Button>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
