import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  Heart, Eye, Flower2, Sun, Clock, CircleDot, Dot, Droplet, Triangle,
  Volume2, VolumeX, ArrowRight, ArrowLeft, CheckCircle2, AlertTriangle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import BottomNav from "@/components/BottomNav";
import { api } from "@/lib/api";

const steps = ["mirror", "standing", "lying", "review"] as const;
const signs = [
  { key: "lump", icon: CircleDot },
  { key: "skin", icon: Dot },
  { key: "discharge", icon: Droplet },
  { key: "shape", icon: Triangle },
];
const voiceLang: Record<string, string> = { fr: "fr-FR", ar: "ar-SA", en: "en-US" };

export default function Exam() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [sub, setSub] = useState(0);
  const [speaking, setSpeaking] = useState(false);
  const [flagged, setFlagged] = useState<string[]>([]);
  const [consent, setConsent] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const key = steps[step];
  const isReview = key === "review";
  const subs = isReview ? [] : (t(`exam.${key}.subs`, { returnObjects: true }) as string[]);
  const isLogged = Boolean(localStorage.getItem("token") ?? sessionStorage.getItem("token"));

  const stopVoice = () => {
    window.speechSynthesis?.cancel();
    setSpeaking(false);
  };

  useEffect(() => stopVoice, []);

  const toggleVoice = () => {
    if (speaking) return stopVoice();
    const u = new SpeechSynthesisUtterance(`${t(`exam.${key}.title`)}. ${t(`exam.${key}.desc`)}`);
    u.lang = voiceLang[i18n.resolvedLanguage ?? "fr"] ?? "fr-FR";
    u.onend = () => setSpeaking(false);
    window.speechSynthesis.speak(u);
    setSpeaking(true);
  };

  const go = (next: number) => {
    stopVoice();
    setStep(next);
    setSub(0);
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const toggleSign = (k: string) =>
    setFlagged((f) => (f.includes(k) ? f.filter((x) => x !== k) : [...f, k]));

  const finish = async () => {
    stopVoice();
    if (!isLogged) return navigate("/login");
    if (!consent) return setError("Cochez la case pour enregistrer votre auto-examen");
    setError("");
    setSaving(true);
    try {
      await api("/api/exams", { signs: flagged, consent: true });
      navigate("/tableau-de-bord");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="px-5 pb-28 pt-4 lg:px-8 lg:pb-10">
      <header className="flex items-center justify-between lg:justify-end">
        <div className="flex items-center gap-3 lg:hidden">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-pink-100 text-pink-600">
            <Heart size={22} />
          </div>
          <div className="leading-tight">
            <p className="font-bold">RoseCheck</p>
            <p className="text-xs text-gray-500">Maroc Santé</p>
          </div>
        </div>
        <LanguageSwitcher />
      </header>

      <div className="mt-4 flex items-center justify-center gap-2 rounded-full border border-pink-200 bg-pink-50 px-4 py-2 text-sm font-medium text-pink-600">
        <Flower2 size={16} /> {t("exam.badge", { n: step + 1 })}
      </div>

      <div className="mt-4 grid grid-cols-4 gap-2">
        {steps.map((s, i) => (
          <button key={s} onClick={() => go(i)} className="text-center">
            <span className={`block h-1.5 rounded-full ${i <= step ? "bg-pink-600" : "bg-pink-200"}`} />
            <span className={`mt-2 block text-xs ${i === step ? "font-semibold text-pink-600" : "text-gray-500"}`}>
              {t(`exam.tabs.${s}`)}
            </span>
          </button>
        ))}
      </div>

      <div className="lg:mt-6 lg:grid lg:grid-cols-2 lg:items-start lg:gap-6">
        <section className="mt-5 rounded-3xl border border-pink-100 bg-white p-4 shadow-sm lg:sticky lg:top-4 lg:mt-0">
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-full bg-pink-50 px-3 py-1 text-sm font-bold text-pink-600">
              0{step + 1}
            </span>
            <span className="flex items-center gap-1.5 text-sm text-gray-600">
              <Eye size={16} className="shrink-0 text-pink-500" /> {t(`exam.${key}.title`)}
            </span>
          </div>

          <div className="mt-4 flex h-56 items-center justify-center overflow-hidden rounded-2xl bg-white lg:h-80">
            <img
              src={`/images/${step + 5}.png`}
              alt={`Étape ${step + 1} de l'autopalpation`}
              className="h-full w-full object-contain"
            />
          </div>

          {!isReview && (
            <div className="mt-4 flex rounded-full bg-pink-50 p-1.5">
              {subs.map((label, i) => (
                <button
                  key={label}
                  onClick={() => setSub(i)}
                  className={`flex-1 rounded-full px-2 py-3 text-sm leading-tight transition lg:text-xs ${
                    sub === i ? "bg-white font-semibold text-pink-600 shadow" : "text-gray-600"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </section>

        <div>
          <h1 className="mt-6 text-center text-2xl font-bold lg:mt-0 lg:text-start">
            {t(`exam.${key}.title`)}
          </h1>
          <p className="mt-2 text-center text-gray-600 lg:text-start">{t(`exam.${key}.desc`)}</p>

          <div className="mt-5 flex flex-wrap justify-center gap-2 text-sm lg:justify-start">
            {!isReview && (
              <>
                <span className="flex items-center gap-1.5 rounded-full border border-pink-100 bg-white px-3 py-2">
                  <Flower2 size={16} className="text-pink-500" /> {t("exam.calm")}
                </span>
                <span className="flex items-center gap-1.5 rounded-full border border-pink-100 bg-white px-3 py-2">
                  <Sun size={16} className="text-pink-500" /> {t("exam.light")}
                </span>
              </>
            )}
            <span className="flex items-center gap-1.5 rounded-full border border-pink-100 bg-white px-3 py-2">
              <Clock size={16} className="text-pink-500" /> {t(`exam.${key}.time`)}
            </span>
          </div>

          <section className="mt-5 rounded-3xl border border-pink-100 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-semibold">
                <Eye size={18} className="shrink-0 text-pink-500" /> {t("exam.signsTitle")}
              </h2>
              <span className="text-xs text-gray-500">
                {isReview ? t("exam.review.prompt") : t("exam.signsSub")}
              </span>
            </div>
            <div className="mt-3 grid grid-cols-4 gap-2">
              {signs.map(({ key: k, icon: Icon }) => {
                const active = flagged.includes(k);
                return (
                  <button
                    key={k}
                    disabled={!isReview}
                    onClick={() => toggleSign(k)}
                    className={`flex flex-col items-center gap-2 rounded-2xl p-2 text-center text-xs transition ${
                      active ? "bg-pink-500 text-white" : "bg-pink-50/60 text-gray-700"
                    }`}
                  >
                    <span
                      className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                        active ? "bg-white/20" : "bg-pink-100 text-pink-600"
                      }`}
                    >
                      <Icon size={18} />
                    </span>
                    {t(`exam.signs.${k}`)}
                  </button>
                );
              })}
            </div>
          </section>

          {isReview && (
            <section
              className={`mt-4 flex gap-3 rounded-2xl border p-4 text-sm ${
                flagged.length
                  ? "border-amber-200 bg-amber-50 text-amber-800"
                  : "border-emerald-200 bg-emerald-50 text-emerald-800"
              }`}
            >
              {flagged.length ? (
                <AlertTriangle className="shrink-0" size={20} />
              ) : (
                <CheckCircle2 className="shrink-0" size={20} />
              )}
              <div>
                <p>{t(flagged.length ? "exam.review.some" : "exam.review.none")}</p>
                {flagged.length > 0 && (
                  <button onClick={() => navigate("/centres")} className="mt-2 font-semibold underline">
                    {t("exam.review.find")}
                  </button>
                )}
              </div>
            </section>
          )}

          {isReview && isLogged && (
            <label className="mt-4 flex cursor-pointer gap-3 rounded-2xl border border-pink-100 bg-white p-4 text-sm text-gray-700">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-0.5 h-5 w-5 shrink-0 accent-pink-600"
              />
              J'accepte l'enregistrement chiffré de mes données de santé.
            </label>
          )}

          {error && <p className="mt-3 text-center text-sm font-medium text-red-600">{error}</p>}

          <button
            onClick={toggleVoice}
            className="mt-5 flex h-14 w-full items-center justify-center gap-2 rounded-full border border-pink-500 bg-white font-semibold text-pink-600"
          >
            {speaking ? <VolumeX size={20} /> : <Volume2 size={20} />}
            {speaking ? t("exam.voiceStop") : t("exam.voice")}
          </button>

          <Button
            onClick={() => (isReview ? finish() : go(step + 1))}
            disabled={saving}
            className="mt-3 h-auto min-h-14 w-full whitespace-normal rounded-full bg-gradient-to-r from-pink-500 to-pink-600 px-6 py-3 text-base shadow-lg shadow-pink-200"
          >
            {isReview
              ? t("exam.finish")
              : t("exam.next", { name: t(`exam.names.${steps[step + 1]}`) })}
            <ArrowRight className="ms-2 shrink-0 rtl:rotate-180" size={18} />
          </Button>

          {step > 0 && (
            <button onClick={() => go(step - 1)} className="mx-auto mt-4 flex items-center gap-2 text-gray-600">
              <ArrowLeft size={16} className="rtl:rotate-180" /> {t("exam.prev")}
            </button>
          )}
        </div>
      </div>

      <p className="mt-6 text-center text-xs text-gray-500">{t("exam.disclaimer")}</p>

      <BottomNav />
    </main>
  );
}