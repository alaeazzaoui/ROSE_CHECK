import { Navigate, Outlet, useLocation } from "react-router-dom";
import { getToken } from "@/lib/session";

// Pages réservées aux comptes : sans session, on passe par la connexion puis on revient ici.
// Une session expirée est détectée au premier appel à l'API (voir lib/api.ts).
export default function RequireAuth() {
  const location = useLocation();
  if (!getToken()) {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?next=${next}`} replace />;
  }
  return <Outlet />;
}
