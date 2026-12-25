import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Lock, Leaf, ShieldPlus, Info, ArrowRight, ShieldCheck } from "lucide-react";
import Logo from "@/components/Logo";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import LanguageSwitcher from "@/components/LanguageSwitcher";

const features = [
  { icon: Lock, key: "f1", bg: "bg-pink-50", color: "text-pink-600" },
  { icon: Leaf, key: "f2", bg: "bg-emerald-50", color: "text-emerald-700" },
  { icon: ShieldPlus, key: "f3", bg: "bg-pink-50", color: "text-pink-600" },
];

export default function Welcome() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [consents, setConsents] = useState([true, true, true]);
  // c1 (données) et c3 (pas un avis médical) sont obligatoires ; c2 (rappels) reste un choix libre.
  const required = consents[0] && consents[2];

  const toggle = (i: number) =>
    setConsents((c) => c.map((v, idx) => (idx === i ? !v : v)));

  return (
    <main className="px-5 pb-10 pt-4">
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-pink-100 text-pink-600">
            <Logo size={28} />
          </div>
          <span className="text-lg font-bold">RoseCheck</span>
        </div>
        <LanguageSwitcher />
      </header>

      <div className="mx-auto mt-4 flex w-fit items-center gap-2 rounded-full bg-pink-50 px-4 py-1.5 text-xs font-medium text-pink-600">
        <ShieldCheck size={14} /> {t("space")}
      </div>

      <div className="mx-auto mt-5 aspect-square w-full max-w-[17rem] overflow-hidden rounded-3xl border-4 border-white shadow-lg shadow-pink-200 lg:hidden">
        <img src="/images/1.png" alt="RoseCheck" className="h-full w-full object-cover" />
      </div>

      <h1 className="mt-6 text-center text-2xl font-bold leading-tight">
        {t("welcome.title1")}{" "}
        <span className="block text-pink-600">{t("welcome.title2")}</span>
      </h1>
      <p className="mt-3 text-center text-gray-600">{t("welcome.subtitle")}</p>

      <section className="mt-6 space-y-3">
        {features.map(({ icon: Icon, key, bg, color }) => (
          <article key={key} className="flex gap-4 rounded-2xl bg-white p-4 shadow-sm">
            <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${bg} ${color}`}>
              <Icon size={20} />
            </div>
            <div>
              <h2 className="font-semibold">{t(`welcome.${key}t`)}</h2>
              <p className="text-sm text-gray-600">{t(`welcome.${key}d`)}</p>
            </div>
          </article>
        ))}
      </section>

      <article className="mt-5 flex items-center gap-4 rounded-2xl bg-white p-3 shadow-sm">
        <img
          src="/images/2.png"
          alt=""
          className="h-20 w-20 shrink-0 rounded-2xl object-cover"
        />
        <div>
          <p className="text-xs font-semibold text-pink-600">{t("welcome.partnerTitle")}</p>
          <p className="mt-1 line-clamp-2 text-sm text-gray-700">{t("welcome.partnerText")}</p>
        </div>
      </article>

      <section className="mt-5 rounded-2xl bg-pink-50 p-4">
        <h3 className="flex items-center gap-2 font-semibold text-pink-600">
          <Info size={18} /> {t("welcome.infoTitle")}
        </h3>
        <p
          className="mt-2 text-sm text-gray-700"
          dangerouslySetInnerHTML={{ __html: t("welcome.infoBody") }}
        />
      </section>

      <h3 className="mt-6 font-semibold">{t("welcome.consentTitle")}</h3>
      <section className="mt-3 space-y-3">
        {["c1", "c2", "c3"].map((k, i) => (
          <label
            key={k}
            className="flex cursor-pointer items-center gap-3 rounded-2xl bg-white p-4 text-sm shadow-sm"
          >
            <Checkbox
              checked={consents[i]}
              onCheckedChange={() => toggle(i)}
              className="data-[state=checked]:border-pink-600 data-[state=checked]:bg-pink-600 data-[checked]:border-pink-600 data-[checked]:bg-pink-600"
            />
            <span>
              {t(`welcome.${k}`)}
              {k === "c2" && <span className="ms-1 text-gray-500">{t("welcome.optional")}</span>}
            </span>
          </label>
        ))}
      </section>

      <Button
        disabled={!required}
        onClick={() => navigate("/auth", { state: { reminders: consents[1] } })}
        className="mt-6 h-14 w-full rounded-full bg-gradient-to-r from-pink-500 to-pink-600 text-base"
      >
        {t("welcome.start")}
        <ArrowRight className="ms-2 rtl:rotate-180" size={18} />
      </Button>

      <p className="mt-4 text-center text-sm">
        <span className="font-semibold text-pink-600">{t("welcome.hasAccount")}</span>
        <span className="mx-2 text-pink-300">•</span>
        <button
          onClick={() => navigate("/login")}
          className="font-semibold text-pink-600 underline"
        >
          {t("welcome.login")}
        </button>
      </p>
      <p className="mt-6 text-center text-xs text-gray-500">{t("welcome.footer")}</p>
    </main>
  );
}