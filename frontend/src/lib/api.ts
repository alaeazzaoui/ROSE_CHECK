import i18n from "@/i18n";
import { clearToken, getToken } from "@/lib/session";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

// Le backend renvoie { detail: { code, message } } : le code est traduit ici,
// le message (en français) ne sert que si le code n'a pas de traduction.
function errorText(status: number, detail: unknown): string {
  if (detail && typeof detail === "object" && "code" in detail) {
    const { code, message } = detail as { code: string; message?: string };
    return i18n.t(`errors.${code}`, { defaultValue: message ?? i18n.t("errors.server_error") });
  }
  if (typeof detail === "string") return detail;
  if (status === 422) return i18n.t("errors.validation");
  return i18n.t("errors.server_error");
}

export async function api<T = unknown>(path: string, body?: unknown): Promise<T> {
  const token = getToken();
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method: body ? "POST" : "GET",
      headers: {
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error(i18n.t("errors.network"));
  }

  const data = await res.json().catch(() => null);

  // Session refusée (expirée, ou compte supprimé depuis un autre appareil) : on déconnecte
  // et on repasse par la connexion, qui ramènera ensuite sur la page en cours.
  if (res.status === 401 && token) {
    clearToken();
    const next = encodeURIComponent(location.pathname + location.search);
    location.assign(`/login?expired=1&next=${next}`);
    return new Promise<T>(() => {}); // la page est quittée : rien d'autre à afficher
  }

  if (!res.ok) throw new Error(errorText(res.status, data?.detail));

  return data as T;
}
