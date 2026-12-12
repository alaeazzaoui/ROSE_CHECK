export type Kind = "mammography" | "ultrasound" | "consultation" | "other";
export type SelfExamStatus = "off" | "done" | "upcoming" | "today" | "late";

export interface Appointment {
  id: string;
  kind: Kind;
  due_date: string;
  note: string | null;
  done: boolean;
}

export interface RemindersOverview {
  prefs: { self_exam_day: number | null; email_opt_in: boolean };
  self_exam: {
    status: SelfExamStatus;
    next_date: string | null;
    last_date: string | null;
    count_this_year: number;
  };
  appointments: Appointment[];
}

export const KINDS: Kind[] = ["mammography", "ultrasound", "consultation", "other"];

const locales: Record<string, string> = { fr: "fr-FR", en: "en-GB", ar: "ar-MA" };

// Les dates arrivent en "AAAA-MM-JJ" : on les lit en heure locale pour ne pas décaler d'un jour.
export function parseDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function formatDate(iso: string, lang: string): string {
  return parseDate(iso).toLocaleDateString(locales[lang] ?? "fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function daysUntil(iso: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((parseDate(iso).getTime() - today.getTime()) / 86_400_000);
}

export function monthsSince(iso: string): number {
  const d = parseDate(iso);
  const now = new Date();
  return (now.getFullYear() - d.getFullYear()) * 12 + now.getMonth() - d.getMonth();
}

export function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
