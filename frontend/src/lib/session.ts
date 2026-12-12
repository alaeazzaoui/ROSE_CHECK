export function getToken(): string | null {
  return localStorage.getItem("token") ?? sessionStorage.getItem("token");
}

export function clearToken(): void {
  localStorage.removeItem("token");
  sessionStorage.removeItem("token");
}

// Page à rouvrir après la connexion : seulement un chemin interne, jamais une autre adresse.
export function safeNext(next: string | null): string {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/tableau-de-bord";
}
