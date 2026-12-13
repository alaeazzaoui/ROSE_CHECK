// Catégories de signalement : les mêmes que côté API (app/reports.py).
export type ReportCategory = "wrong_answer" | "bug" | "display" | "account" | "other";
export const REPORT_CATEGORIES: ReportCategory[] = ["wrong_answer", "bug", "display", "account", "other"];
