import { useEffect, useState } from "react";
import { RefreshCw, Users } from "lucide-react";
import { api } from "@/lib/api";

// Tableau des comptes inscrits, affiché seulement dans le profil de l'administratrice
// (le serveur refuse la liste à tout autre compte). Aucune donnée de santé.
type AdminUser = {
  email: string;
  first_name: string | null;
  language: string;
  age_band: string | null;
  verified: boolean;
  last_login_at: string | null;
  created_at: string;
};
type AdminList = { total: number; verified: number; users: AdminUser[] };

const AGES: Record<string, string> = { lt45: "18-44", "45_49": "45-49", "50_54": "50-54", "55plus": "55 +" };
const date = (d: string | null) =>
  d ? new Date(d).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }) : "-";

export default function AdminUsers() {
  const [data, setData] = useState<AdminList | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const fetchList = () =>
    api<AdminList>("/api/admin/users")
      .then(setData)
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));

  const load = () => {
    setLoading(true);
    setError("");
    fetchList();
  };

  useEffect(() => {
    fetchList();
  }, []);

  return (
    <section className="mt-5 rounded-3xl border border-pink-100 bg-white p-5 shadow-md shadow-pink-100" dir="ltr">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-bold">
          <Users size={18} className="text-pink-500" /> Comptes inscrits
        </h2>
        <button
          onClick={load}
          disabled={loading}
          className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs text-gray-600 hover:bg-pink-50"
        >
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} /> Actualiser
        </button>
      </div>

      {data && (
        <p className="mt-2 text-sm text-gray-600">
          <b className="text-pink-600">{data.total}</b> compte(s), dont <b>{data.verified}</b> avec l'e-mail validé.
        </p>
      )}
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}

      {data && data.users.length > 0 && (
        <div className="mt-3 max-h-96 overflow-auto rounded-2xl border border-pink-100">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead className="sticky top-0 bg-pink-50 text-gray-600">
              <tr>
                <th className="px-3 py-2">Inscription</th>
                <th className="px-3 py-2">E-mail</th>
                <th className="px-3 py-2">Prénom</th>
                <th className="px-3 py-2">Langue</th>
                <th className="px-3 py-2">Âge</th>
                <th className="px-3 py-2">Validé</th>
                <th className="px-3 py-2">Dernière connexion</th>
              </tr>
            </thead>
            <tbody>
              {data.users.map((u) => (
                <tr key={u.email} className="border-t border-pink-50">
                  <td className="whitespace-nowrap px-3 py-2">{date(u.created_at)}</td>
                  <td className="px-3 py-2">{u.email}</td>
                  <td className="px-3 py-2">{u.first_name ?? "-"}</td>
                  <td className="px-3 py-2 uppercase">{u.language}</td>
                  <td className="whitespace-nowrap px-3 py-2">{u.age_band ? AGES[u.age_band] : "-"}</td>
                  <td className="px-3 py-2">{u.verified ? "✓" : "non"}</td>
                  <td className="whitespace-nowrap px-3 py-2">{date(u.last_login_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
