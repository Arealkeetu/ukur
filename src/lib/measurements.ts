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

// Newest set older than 2 months → prompt to re-measure.
export function needsRemeasure(takenAt: string | null | undefined, today = new Date()): boolean {
  if (!takenAt) return false;
  const taken = new Date(`${takenAt}T00:00:00`);
  if (Number.isNaN(taken.getTime())) return false;
  const twoMonthsAgo = new Date(today);
  twoMonthsAgo.setMonth(twoMonthsAgo.getMonth() - 2);
  return taken < twoMonthsAgo;
}
