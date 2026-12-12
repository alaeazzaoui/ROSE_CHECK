import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { CalendarDays, ClipboardCheck, LogOut, UserRound } from "lucide-react";
import { api } from "@/lib/api";

type Me = { email: string; language: string; age_band: string | null };
type Exam = { id: string; exam_date: string; has_change: boolean };

const ageLabels: Record<string, string> = {
  lt45: "Moins de 45 ans",
  "45_49": "45 - 49 ans",
  "50_54": "50 - 54 ans",
  "55plus": "55 ans et +",
};

export default function ProfileCard() {
  const { i18n } = useTranslation();
  const navigate = useNavigate();
  const [me, setMe] = useState<Me | null>(null);
  const [exams, setExams] = useState<Exam[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api<Me>("/api/auth/me"), api<Exam[]>("/api/exams")])
      .then(([user, list]) => {
        setMe(user);
        setExams(list);
      })
      .catch(() => setMe(null))
      .finally(() => setLoading(false));
  }, []);

  const logout = () => {
    localStorage.removeItem("token");
    sessionStorage.removeItem("token");
    navigate("/login");
  };

  if (loading) return null;

  if (!me) {
    return (
      <section className="mt-5 rounded-3xl border border-pink-100 bg-white p-5 text-center shadow-sm">
        <p className="text-sm text-gray-600">Connectez-vous pour voir votre profil.</p>
        <button
          onClick={() => navigate("/login")}
          className="mt-3 rounded-full bg-gradient-to-r from-pink-500 to-pink-600 px-6 py-2 text-sm font-semibold text-white"
        >
          Se connecter
        </button>
      </section>
    );
  }

  const last = exams[0];

  return (
    <section className="mt-5 overflow-hidden rounded-3xl border border-pink-100 bg-white shadow-md shadow-pink-100">
      <div className="h-2 bg-gradient-to-r from-pink-400 to-pink-600" />
      <div className="p-5">
        <div className="flex items-center gap-3">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-pink-500 to-pink-600 text-xl font-bold uppercase text-white">
            {me.email[0]}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate font-bold">{me.email}</p>
            <p className="flex items-center gap-1 text-sm text-gray-500">
              <UserRound size={14} className="text-pink-500" />
              {me.age_band ? ageLabels[me.age_band] : "Âge non renseigné"}
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <div className="rounded-2xl bg-pink-50/60 p-3">
            <p className="flex items-center gap-1.5 text-xs text-gray-500">
              <ClipboardCheck size={14} className="text-pink-500" /> Auto-examens
            </p>
            <p className="mt-1 text-lg font-bold text-pink-600">{exams.length}</p>
          </div>
          <div className="rounded-2xl bg-pink-50/60 p-3">
            <p className="flex items-center gap-1.5 text-xs text-gray-500">
              <CalendarDays size={14} className="text-pink-500" /> Dernier
            </p>
            <p className="mt-1 text-sm font-bold">
              {last
                ? new Date(`${last.exam_date}T00:00:00`).toLocaleDateString(i18n.language)
                : "Aucun"}
            </p>
          </div>
        </div>

        {last?.has_change && (
          <button
            onClick={() => navigate("/centres")}
            className="mt-3 w-full rounded-2xl bg-amber-50 p-3 text-sm font-medium text-amber-800"
          >
            Un signe a été noté : consultez un centre
          </button>
        )}

        <button
          onClick={logout}
          className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-pink-200 text-sm font-semibold text-pink-600"
        >
          <LogOut size={16} /> Se déconnecter
        </button>
      </div>
    </section>
  );
}