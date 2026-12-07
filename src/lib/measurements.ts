// Her 23 measurements, in the exact order of the paper form. Unit: inches,
// quarters allowed (e.g. 36.75).
export type MeasurementField = { key: string; label: string };

export const MEASUREMENTS: MeasurementField[] = [
  { key: "leher", label: "Leher" },
  { key: "bahu", label: "Bahu" },
  { key: "lb_tgn", label: "Lb Tgn" },
  { key: "per_tgn", label: "Per Tgn / Cuff" },
  { key: "lengan", label: "Lengan" },
  { key: "siku", label: "Siku" },
  { key: "dada", label: "Dada" },
  { key: "bukaan_depan", label: "Bukaan depan" },
  { key: "bukaan_blkg", label: "Bukaan blkg" },
  { key: "pinggang", label: "Pinggang" },
  { key: "ping_kain", label: "Ping Kain / Seluar" },
  { key: "punggung", label: "Punggung" },
  { key: "bp_dpn", label: "B-P dpn" },
  { key: "bp_blkg", label: "B-P blkg" },
  { key: "pi_pu", label: "Pi - Pu" },
  { key: "bahu_mercu", label: "Bahu - Mercu" },
  { key: "m_m", label: "M-M" },
  { key: "lb_baju", label: "Lb Baju" },
  { key: "lb_kain", label: "Lb Kain" },
  { key: "cawat", label: "Cawat" },
  { key: "peha", label: "Peha" },
  { key: "kaki", label: "Kaki" },
  { key: "perut", label: "Perut" },
];

export type MeasurementValues = Record<string, number | null | undefined>;

// The database ALWAYS stores inches; "cm" is only a display/input choice.
export type Unit = "in" | "cm";

// Inches → what she sees. "in": up to 2 decimals, no trailing zeros (36.75,
// 36, 36.5). "cm": 1 decimal (93.3).
export function toDisplay(inches: number | null | undefined, unit: Unit): string {
  if (inches == null || Number.isNaN(inches)) return "—";
  if (unit === "cm") return (inches * 2.54).toFixed(1);
  const s = Math.round(inches * 100) / 100;
  return String(s);
}

// What she types → inches. "cm" is ÷ 2.54, rounded to 2 decimals. Null when
// the input isn't a positive number.
export function fromInput(raw: string, unit: Unit): number | null {
  const n = Number(raw.trim());
  if (raw.trim() === "" || Number.isNaN(n) || n <= 0) return null;
  const inches = unit === "cm" ? n / 2.54 : n;
  return Math.round(inches * 100) / 100;
}

// Newest set older than 2 months → prompt to re-measure.
export function needsRemeasure(takenAt: string | null | undefined, today = new Date()): boolean {
  if (!takenAt) return false;
  const taken = new Date(`${takenAt}T00:00:00`);
  if (Number.isNaN(taken.getTime())) return false;
  const twoMonthsAgo = new Date(today);
  twoMonthsAgo.setMonth(twoMonthsAgo.getMonth() - 2);
  return taken < twoMonthsAgo;
}
