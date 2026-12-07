// Date helpers for "YYYY-MM-DD" strings. Dates d/m/y (7/12/2026), never
// new Date(iso) — that parses as UTC and shifts the day in some timezones.

export function fmtDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return "—";
  return `${d}/${m}/${y}`;
}

// Whole days from `today` to `iso`; negative when late. Both "YYYY-MM-DD".
export function daysLeft(iso: string, today: string): number {
  const toUTC = (s: string) => {
    const [y, m, d] = s.split("-").map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((toUTC(iso) - toUTC(today)) / 86_400_000);
}

export type DaysLeftTone = "late" | "soon" | "ok";

// Words for the days left, so it's never colour only (DESIGN.md).
export function daysLeftLabel(
  iso: string,
  today: string
): { text: string; tone: DaysLeftTone } {
  const n = daysLeft(iso, today);
  if (n < 0) {
    const late = -n;
    return { text: late === 1 ? "1 day late" : `${late} days late`, tone: "late" };
  }
  if (n === 0) return { text: "Due today", tone: "soon" };
  if (n <= 2) return { text: n === 1 ? "1 day left" : "2 days left", tone: "soon" };
  return { text: `${n} days left`, tone: "ok" };
}
