import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  Search, Navigation, List, Map as MapIcon, BriefcaseMedical, Maximize,
  Clock, MapPin, Calendar, Phone, CornerUpRight, ShieldCheck, CalendarPlus, ChevronDown,
} from "lucide-react";
import Logo from "@/components/Logo";
import { Button } from "@/components/ui/button";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import BottomNav from "@/components/BottomNav";
import HelpCard from "@/components/HelpCard";
import MobileUnitsCard from "@/components/MobileUnitsCard";
import CentresMap from "@/components/CentresMap";
import { api } from "@/lib/api";

type Centre = {
  id: string;
  name: string;
  city: string;
  address: string | null;
  phone: string | null;
  opening_hours: string | null;
  latitude: number | null;
  longitude: number | null;
  type: "public" | "private";
};

const filters = [
  { key: "all", label: "near" },
  { key: "public", label: "public" },
  { key: "private", label: "private" },
];

function distanceKm(a: [number, number], b: [number, number]) {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b[0] - a[0]);
  const dLon = rad(b[1] - a[1]);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

export default function Centres() {
  const { t } = useTranslation();
  const [centers, setCenters] = useState<Centre[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [showMap, setShowMap] = useState(false);
  const navigate = useNavigate();
  const [bookingFor, setBookingFor] = useState<string | null>(null);
  const [position, setPosition] = useState<[number, number] | null>(null);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState("");

  useEffect(() => {
    api<Centre[]>("/api/centres")
      .then(setCenters)
      .catch(() => setError("Impossible de charger les centres"))
      .finally(() => setLoading(false));
  }, []);

  const locate = () => {
    setGeoError("");
    if (!navigator.geolocation) {
      setGeoError("La localisation n'est pas disponible sur cet appareil");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setPosition([p.coords.latitude, p.coords.longitude]);
        setLocating(false);
      },
      () => {
        setGeoError("Position refusée : autorisez la localisation dans le navigateur");
        setLocating(false);
      },
      { timeout: 10000 }
    );
  };

  const onFilter = (key: string) => {
    setFilter(key);
    if (key === "all") locate();
  };

  const results = useMemo(() => {
    const list = centers
      .filter(
        (c) =>
          (filter === "all" || c.type === filter) &&
          `${c.name} ${c.city} ${c.address ?? ""}`
            .toLowerCase()
            .includes(query.trim().toLowerCase())
      )
      .map((c) => ({
        ...c,
        km:
          position && c.latitude != null && c.longitude != null
            ? distanceKm(position, [c.latitude, c.longitude])
            : null,
      }));
    if (position) {
      list.sort((a, b) => (a.km ?? Infinity) - (b.km ?? Infinity));
    }
    return list;
  }, [centers, filter, query, position]);

  const tabClass = (active: boolean) =>
    `flex flex-1 items-center justify-center gap-2 rounded-full py-2 text-sm font-semibold ${
      active ? "bg-white text-pink-600 shadow-sm" : "text-gray-600"
    }`;

  return (
    <main className="pb-28 lg:pb-10">
      <header className="flex items-center justify-between border-b border-pink-100 bg-white px-5 py-3 lg:hidden">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-pink-100 text-pink-600">
            <Logo size={28} />
          </div>
          <span className="text-lg font-bold">RoseCheck</span>
        </div>
        <LanguageSwitcher />
      </header>

      <div className="px-5 lg:px-8 lg:pt-4">
        <div className="mt-4 flex items-center justify-between gap-3 lg:mt-0">
          <div className="flex w-fit items-center gap-2 rounded-full border border-pink-200 bg-pink-50 px-4 py-1.5 text-xs font-medium text-pink-600">
            <ShieldCheck size={14} /> {t("centres.badge")}
          </div>
          <div className="hidden lg:block">
            <LanguageSwitcher />
          </div>
        </div>

        <h1 className="mt-4 text-2xl font-bold lg:mt-3 lg:text-3xl">{t("centres.title")}</h1>
        <p className="mt-2 text-gray-600">{t("centres.subtitle")}</p>

        <div className="lg:mt-4 lg:flex lg:items-center lg:gap-4">
          <div className="relative mt-4 lg:mt-0 lg:w-72 lg:shrink-0">
            <Search
              className="absolute start-4 top-1/2 -translate-y-1/2 text-pink-500 lg:size-4"
              size={20}
            />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("centres.search")}
              className="h-14 w-full rounded-full border border-pink-200 bg-white ps-12 pe-4 text-sm outline-none focus:border-pink-400 lg:h-10"
            />
          </div>

          <div className="mt-3 flex gap-2 overflow-x-auto pb-1 lg:mt-0 lg:flex-wrap lg:items-center lg:overflow-visible lg:pb-0">
            {filters.map((f) => (
              <button
                key={f.key}
                onClick={() => onFilter(f.key)}
                className={`flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium lg:h-10 lg:py-0 ${
                  filter === f.key
                    ? "border-transparent bg-gradient-to-r from-pink-500 to-pink-600 text-white"
                    : "border-pink-200 bg-white"
                }`}
              >
                {f.key === "all" && <Navigation size={14} className={locating ? "animate-pulse" : ""} />}
                {t(`centres.${f.label}`)}
              </button>
            ))}
          </div>
        </div>

        {geoError && <p className="mt-3 text-center text-sm font-medium text-red-600">{geoError}</p>}

        <div className="mt-3 flex rounded-full border border-pink-200 bg-pink-100 p-1">
          <button onClick={() => setShowMap(false)} className={tabClass(!showMap)}>
            <List size={16} /> {t("centres.list")}
          </button>
          <button onClick={() => setShowMap(true)} className={tabClass(showMap)}>
            <MapIcon size={16} /> {t("centres.map")}
          </button>
        </div>

        <div
          className={`relative mt-4 overflow-hidden rounded-3xl border border-pink-200 ${
            showMap ? "h-96 lg:h-[30rem]" : "h-48 lg:h-56"
          }`}
        >
          <CentresMap centres={results} position={position} className="h-full w-full" />
          <button
            onClick={() => setShowMap((v) => !v)}
            className="absolute bottom-3 end-3 z-10 flex items-center gap-1 rounded-full border border-pink-200 bg-white px-3 py-1 text-xs font-medium text-pink-600 shadow"
          >
            <Maximize size={12} /> {t(showMap ? "centres.reduce" : "centres.expand")}
          </button>
        </div>

        {!showMap && (
          <div className="lg:mt-5 lg:grid lg:grid-cols-2 lg:gap-5">
            {results.map((c) => (
              <section
                key={c.id}
                className="mt-5 overflow-hidden rounded-3xl border border-pink-100 bg-white shadow-md shadow-pink-100 lg:mt-0"
              >
                <div
                  className={`h-2 bg-gradient-to-r ${
                    c.type === "public" ? "from-emerald-400 to-emerald-500" : "from-pink-400 to-pink-600"
                  }`}
                />

                <div className="p-5">
                  <div className="flex items-start gap-3">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-pink-50 text-pink-600">
                      <BriefcaseMedical size={22} />
                    </div>
                    <div className="flex-1">
                      <h2 className="text-lg font-bold leading-snug">{c.name}</h2>
                      <p className="mt-1 flex items-center gap-1 text-sm text-gray-500">
                        <MapPin size={14} className="shrink-0 text-pink-500" />
                        {c.address ? `${c.address}, ${c.city}` : c.city}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    <span
                      className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${
                        c.type === "public" ? "bg-emerald-50 text-emerald-700" : "bg-pink-50 text-pink-600"
                      }`}
                    >
                      {t(`centres.${c.type}`)}
                    </span>
                    {c.km != null && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-pink-50 px-3 py-1 text-xs font-semibold text-pink-600">
                        <Navigation size={12} /> <bdi>{c.km.toFixed(1)} km</bdi>
                      </span>
                    )}
                  </div>

                  {c.opening_hours && (
                    <p className="mt-3 flex items-center gap-2 rounded-2xl bg-pink-50/60 px-4 py-3 text-sm font-medium text-gray-700">
                      <Clock size={16} className="text-pink-500" /> {c.opening_hours}
                    </p>
                  )}

                  <Button
                    onClick={() => setBookingFor((id) => (id === c.id ? null : c.id))}
                    aria-expanded={bookingFor === c.id}
                    className="mt-4 h-12 w-full rounded-2xl bg-gradient-to-r from-pink-500 to-pink-600"
                  >
                    <Calendar className="me-2" size={16} /> {t("centres.book")}
                    <ChevronDown size={16} className={`ms-1 ${bookingFor === c.id ? "rotate-180" : ""}`} />
                  </Button>

                  {/* Pas de réservation en ligne : on explique comment faire, en deux étapes. */}
                  {bookingFor === c.id && (
                    <div className="mt-2 rounded-2xl border border-pink-100 bg-pink-50/60 p-4 text-sm">
                      <p className="text-gray-700">{t("centres.bookHow")}</p>
                      <ol className="mt-3 space-y-2">
                        <li className="flex items-center gap-3">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-pink-600 text-xs font-bold text-white">1</span>
                          {c.phone ? (
                            <a href={`tel:${c.phone}`} className="font-semibold text-pink-700 underline">
                              {t("centres.bookCall")} <bdi>{c.phone}</bdi>
                            </a>
                          ) : (
                            <span className="text-gray-700">{t("centres.bookNoPhone")}</span>
                          )}
                        </li>
                        <li className="flex items-center gap-3">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-pink-600 text-xs font-bold text-white">2</span>
                          <button
                            onClick={() =>
                              navigate(`/rappels?centre=${encodeURIComponent(`${c.name}, ${c.city}`)}`)
                            }
                            className="flex items-center gap-1 text-start font-semibold text-pink-700 underline"
                          >
                            <CalendarPlus size={14} className="shrink-0" /> {t("centres.bookSave")}
                          </button>
                        </li>
                      </ol>
                    </div>
                  )}

                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {c.phone && (
                      <a
                        href={`tel:${c.phone}`}
                        className="flex h-11 items-center justify-center gap-2 rounded-2xl bg-emerald-50 text-sm font-semibold text-emerald-700"
                      >
                        <Phone size={16} /> {t("centres.call")}
                      </a>
                    )}
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${c.name} ${c.address ?? ""} ${c.city}`)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="flex h-11 items-center justify-center gap-2 rounded-2xl border border-pink-200 text-sm font-semibold text-pink-600"
                    >
                      <CornerUpRight className="rtl:-scale-x-100" size={16} /> {t("centres.directions")}
                    </a>
                  </div>
                </div>
              </section>
            ))}
          </div>
        )}

        {loading && <p className="mt-4 text-center text-sm text-gray-500">...</p>}
        {error && <p className="mt-4 text-center text-sm text-red-600">{error}</p>}
        {!showMap && !loading && !error && results.length === 0 && (
          <p className="mt-4 text-center text-sm text-gray-500">{t("centres.empty")}</p>
        )}

        <div className="lg:mt-5 lg:grid lg:grid-cols-2 lg:items-start lg:gap-5">
          <MobileUnitsCard />

          <div className="lg:[&>section]:mt-0">
            <HelpCard />
          </div>
        </div>

        <p className="mt-6 flex items-center justify-center gap-2 text-sm font-semibold">
          <ShieldCheck size={16} className="text-emerald-600" /> {t("centres.cndp")}
        </p>
        <p className="mt-2 text-center text-xs text-gray-500">{t("centres.disclaimer")}</p>
      </div>

      <BottomNav />
    </main>
  );
}