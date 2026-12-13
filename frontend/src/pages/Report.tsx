import { useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowLeft, Flag } from "lucide-react";
import BottomNav from "@/components/BottomNav";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { ReportForm } from "@/components/ReportProblem";
import { REPORT_CATEGORIES, type ReportCategory } from "@/lib/reports";
import { getToken, safeNext } from "@/lib/session";

// Page « Signaler un problème » : ouverte avec ou sans compte (une testeuse qui n'arrive pas
// à se connecter doit pouvoir le signaler).
export default function Report() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const loggedIn = Boolean(getToken());

  // Page d'origine : seulement un chemin interne (comme après la connexion).
  const fallback = loggedIn ? "/tableau-de-bord" : "/login";
  const depuis = params.get("depuis");
  const from = depuis && !depuis.startsWith("/signaler") ? safeNext(depuis) : fallback;
  const requested = params.get("categorie") as ReportCategory | null;
  const category = requested && REPORT_CATEGORIES.includes(requested) ? requested : "bug";

  return (
    <main className={`px-5 pt-4 lg:px-8 ${loggedIn ? "pb-28 lg:pb-10" : "pb-10"}`}>
      <header className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate(from)}
            aria-label={t("report.back")}
            className="flex h-11 w-11 items-center justify-center rounded-xl bg-pink-100 text-pink-600 hover:bg-pink-200"
          >
            <ArrowLeft size={20} className="rtl:rotate-180" />
          </button>
          <div className="leading-tight">
            <h1 className="flex items-center gap-2 text-xl font-bold">
              <Flag size={18} className="text-pink-600" /> {t("report.title")}
            </h1>
            <p className="text-xs text-gray-500">{t("report.subtitle")}</p>
          </div>
        </div>
        <LanguageSwitcher />
      </header>

      <section className="mt-5 rounded-3xl border border-pink-100 bg-white p-5 shadow-md shadow-pink-100 lg:max-w-2xl">
        <ReportForm category={category} page={from} doneLabel={t("report.back")} onDone={() => navigate(from)} />
      </section>

      {loggedIn && <BottomNav />}
    </main>
  );
}
