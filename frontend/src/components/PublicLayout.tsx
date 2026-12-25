import { Outlet, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ShieldCheck } from "lucide-react";
import Logo from "@/components/Logo";
import { ReportProblemLink } from "@/components/ReportProblem";
import Signature from "@/components/Signature";

// Image du panneau de gauche (ordinateur) selon la page ; reprend l'image qu'affiche la page sur mobile.
const heroes: Record<string, string> = {
  "/": "/images/1.png",
  "/auth": "/images/4.png",
  "/login": "/images/3.png",
  "/mot-de-passe-oublie": "/images/3.png",
};

// Pages publiques : une colonne sur mobile ; sur ordinateur, panneau d'image fixe + contenu.
export default function PublicLayout() {
  const { t } = useTranslation();
  const { pathname } = useLocation();

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,34rem)] xl:grid-cols-2">
      <aside className="hidden lg:block">
        <div className="sticky top-0 h-screen overflow-hidden">
          <img
            src={heroes[pathname] ?? "/images/1.png"}
            alt=""
            className="absolute inset-0 h-full w-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-pink-950/90 via-pink-900/45 to-pink-900/10" />

          <div className="relative flex h-full flex-col justify-between p-10 text-white xl:p-14">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-pink-600 shadow-lg">
                <Logo size={30} />
              </div>
              <span className="text-xl font-bold tracking-wide">RoseCheck</span>
            </div>

            <div className="max-w-lg">
              <h2 className="text-4xl font-bold leading-tight xl:text-5xl">
                {t("welcome.title1")} <span className="text-pink-200">{t("welcome.title2")}</span>
              </h2>
              <p className="mt-4 text-lg text-pink-50/90">{t("welcome.subtitle")}</p>
              <p className="mt-8 flex items-center gap-2 text-sm text-pink-100">
                <ShieldCheck size={16} className="shrink-0" /> {t("welcome.footer")}
              </p>
            </div>
          </div>
        </div>
      </aside>

      <div className="mx-auto min-h-screen w-full max-w-md lg:max-w-lg lg:px-6 lg:py-8">
        <Outlet />
        {/* Accessible même sans compte : une testeuse qui n'arrive pas à se connecter peut le signaler. */}
        <div className="flex justify-center pb-6 pt-2">
          <ReportProblemLink
            category="account"
            className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs text-gray-500 hover:bg-pink-50 hover:text-pink-700"
          />
        </div>
        <Signature className="pb-6" />
      </div>
    </div>
  );
}
