import { NavLink, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  LayoutGrid, Heart, MessageSquare, MapPin, UserRound, ChevronRight, PhoneCall, Bell, BookOpen, Flag,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

const items = [
  { to: "/tableau-de-bord", icon: LayoutGrid, label: "nav.home" },
  { to: "/depistage", icon: Heart, label: "nav.exam" },
  { to: "/rappels", icon: Bell, label: "nav.reminders" },
  // Pas de place pour un 6e onglet sur mobile : le Journal y est accessible depuis le Profil.
  { to: "/journal", icon: BookOpen, label: "nav.journal", desktopOnly: true },
  { to: "/chat", icon: MessageSquare, label: "nav.chat" },
  { to: "/centres", icon: MapPin, label: "nav.centers" },
];

function Item({ to, icon: Icon, text, className = "" }: {
  to: string; icon: LucideIcon; text: string; className?: string;
}) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        `group flex flex-col items-center gap-1 rounded-full px-3 py-1 text-[11px] font-medium transition-all lg:flex-row lg:gap-3 lg:rounded-2xl lg:p-1.5 lg:text-sm ${
          isActive
            ? "bg-pink-50 text-pink-600 lg:bg-white lg:font-semibold lg:text-pink-700 lg:shadow-lg lg:shadow-pink-950/30"
            : "text-gray-500 lg:text-pink-100 lg:hover:bg-white/10 lg:hover:text-white"
        } ${className}`
      }
    >
      {({ isActive }) => (
        <>
          <span
            className={`flex items-center justify-center lg:h-9 lg:w-9 lg:shrink-0 lg:rounded-xl ${
              isActive
                ? "lg:bg-gradient-to-br lg:from-pink-500 lg:to-pink-700 lg:text-white"
                : "lg:bg-white/10"
            }`}
          >
            <Icon size={20} />
          </span>
          <span className="lg:flex-1">{text}</span>
          {isActive && <ChevronRight size={16} className="hidden lg:block rtl:rotate-180" />}
        </>
      )}
    </NavLink>
  );
}

export default function BottomNav() {
  const { t } = useTranslation();
  const { pathname } = useLocation();

  return (
    <nav className="fixed bottom-0 left-1/2 z-50 flex w-full max-w-md -translate-x-1/2 justify-around border-t border-pink-100 bg-white/95 px-2 py-2 backdrop-blur lg:bottom-2 lg:left-2 lg:top-2 lg:w-56 lg:translate-x-0 lg:flex-col lg:justify-start lg:gap-1 lg:overflow-hidden lg:rounded-[1.75rem] lg:border-t-0 lg:bg-gradient-to-b lg:from-pink-700 lg:to-pink-900 lg:p-3 lg:shadow-2xl lg:shadow-pink-300/50 lg:rtl:left-auto lg:rtl:right-2">
      <div className="mb-1 hidden shrink-0 items-center gap-3 border-b border-white/15 pb-3 pt-1 lg:flex">
        <div className="flex h-11 w-11 shrink-0 rotate-3 items-center justify-center rounded-2xl bg-white text-pink-600 shadow-lg">
          <Heart size={24} fill="currentColor" />
        </div>
        <div className="leading-tight">
          <span className="block text-lg font-bold tracking-wide text-white">RoseCheck</span>
          <span className="text-[11px] text-pink-100">Maroc Santé</span>
        </div>
      </div>

      {/* Sur mobile, "contents" laisse les onglets directement dans la barre du bas. */}
      <div className="contents lg:-mx-1 lg:flex lg:min-h-0 lg:flex-1 lg:flex-col lg:gap-1 lg:overflow-y-auto lg:px-1 no-scrollbar">
        {items.map(({ to, icon, label, desktopOnly }) =>
          desktopOnly ? (
            <div key={to} className="hidden lg:block">
              <Item to={to} icon={icon} text={t(label)} />
            </div>
          ) : (
            <Item key={to} to={to} icon={icon} text={t(label)} />
          )
        )}
      </div>

      <div className="hidden shrink-0 space-y-2 pt-2 lg:block">
        <a
          href="tel:0800002424"
          className="flex items-center gap-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-emerald-600 px-3 py-2 text-white shadow-lg shadow-emerald-900/30 transition hover:from-emerald-400 hover:to-emerald-500"
        >
          <PhoneCall size={18} className="shrink-0" />
          <span className="leading-tight">
            <span className="block text-[10px] text-emerald-50">{t("centres.hotline")}</span>
            <bdi className="block text-sm font-bold">0800 00 24 24</bdi>
          </span>
        </a>
        <NavLink
          to={`/signaler?depuis=${encodeURIComponent(pathname)}`}
          className={({ isActive }) =>
            `flex w-full items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-medium transition ${
              isActive ? "bg-white text-pink-700" : "text-pink-100 hover:bg-white/10 hover:text-white"
            }`
          }
        >
          <Flag size={16} className="shrink-0" /> {t("report.open")}
        </NavLink>
        <Item to="/profil" icon={UserRound} text={t("profile.title")} />
      </div>
    </nav>
  );
}