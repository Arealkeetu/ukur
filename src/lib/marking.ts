// The tailor's marking sheet: turn a customer's measurements into the chalk
// marks for each pattern piece. Every mark is measured DOWN from the top line
// and ACROSS (width) from the centre edge, with allowances already added.
// All numbers are inches, rounded to the nearest quarter.
import { MEASUREMENTS, type MeasurementValues } from "./measurements";

export type Garment = "kurung_moden" | "kurung_pahang";

export type Mark = {
  name: string;
  down: number | null;
  across: number | null;
  downHow: string;
  acrossHow: string;
  assumed: boolean;
};

export type Piece = {
  key: "front" | "back" | "sleeve" | "kain_front" | "kain_back";
  name: string;
  cut: string;
  marks: Mark[];
  notes: string[];
};

export type MarkingSheet = { garment: Garment; pieces: Piece[]; missing: string[] };

// Mum's own numbers — not defaults.
const SEAM = 0.75;
const HEM = 1;
const JOIN = 0.5; // sleeve join, chalked like a seam
const NECKLINE = 0.25;

// Defaults: not Mum's own rule, so any mark using one is "assumed".
const EASE: Record<Garment, { dada: number; pinggang: number; punggung: number }> = {
  kurung_moden: { dada: 2, pinggang: 1, punggung: 2 },
  kurung_pahang: { dada: 4, pinggang: 4, punggung: 3 },
};
const FLARE = 1;
const FRONT_NECK = 3;
const BACK_NECK = 1;
const BUTTON_STAND = 1.25;
const SLEEVE_EASE = 1; // upper arm and elbow
const WRIST_EASE = 0.5;
const ELBOW_AT = 0.55; // elbow sits at this fraction of Lb Tgn
const NECK_FACING = 2.5;

const LABELS: Record<string, string> = Object.fromEntries(
  MEASUREMENTS.map((f) => [f.key, f.label])
);

export function quarter(n: number): number {
  return Math.round(n * 4) / 4;
}

// 10 → "10", 10.25 → "10¼", 10.5 → "10½", 0.75 → "¾", null → "—".
export function fmtIn(n: number | null): string {
  if (n == null) return "—";
  const quarters = Math.round(quarter(n) * 4);
  const whole = Math.floor(quarters / 4);
  const frac = ["", "¼", "½", "¾"][quarters % 4] ?? "";
  if (whole === 0) return frac || "0";
  return `${whole}${frac}`;
}

// One number in a mark's sum: what it adds and how it reads aloud.
// value null → the measurement it needs is missing.
type Part = { value: number | null; text: string; assumed: boolean };

type Ctx = { m: MeasurementValues; used: Set<string> };

function meas(
  ctx: Ctx,
  key: string,
  opts: { div?: number; mul?: number; assumed?: boolean } = {}
): Part {
  ctx.used.add(key);
  const label = LABELS[key] ?? key;
  const v = ctx.m[key];
  const shown = v == null || Number.isNaN(v) ? null : v;
  let text = `${label} ${fmtIn(shown)}`;
  if (opts.div) text += ` ÷ ${opts.div}`;
  if (opts.mul) text += ` × ${opts.mul}`;
  if (shown == null) return { value: null, text, assumed: opts.assumed ?? false };
  const value = opts.mul != null ? shown * opts.mul : shown / (opts.div ?? 1);
  return { value, text, assumed: opts.assumed ?? false };
}

// q(X) = X ÷ 4 + ease ÷ 4, written out.
function q(ctx: Ctx, key: string, ease: number): Part {
  const base = meas(ctx, key);
  return {
    value: base.value == null ? null : base.value / 4 + ease / 4,
    text: `${base.text} ÷ 4 + ease ${fmtIn(ease / 4)}`,
    assumed: true,
  };
}

function c(value: number, text: string, assumed = false): Part {
  return { value, text, assumed };
}

const seam = () => c(SEAM, `${fmtIn(SEAM)} seam`);
const hem = () => c(HEM, `${fmtIn(HEM)} hem`);
const join = () => c(JOIN, `${fmtIn(JOIN)} seam`);
const flare = () => c(FLARE, `${fmtIn(FLARE)} flare`, true);

function total(parts: Part[]): number | null {
  if (parts.some((p) => p.value == null)) return null;
  return quarter(parts.reduce((s, p) => s + (p.value as number), 0));
}

// A mark is null (both down and across) if any measurement it uses is missing.
function mark(name: string, down: Part[], across: Part[]): Mark {
  const missing = [...down, ...across].some((p) => p.value == null);
  return {
    name,
    down: missing ? null : total(down),
    across: missing ? null : total(across),
    downHow: down.length ? down.map((p) => p.text).join(" + ") : "top line",
    acrossHow: across.length ? across.map((p) => p.text).join(" + ") : "0",
    assumed: [...down, ...across].some((p) => p.assumed),
  };
}

function bajuPiece(ctx: Ctx, garment: Garment, which: "front" | "back"): Piece {
  const front = which === "front";
  const bp = front ? "bp_dpn" : "bp_blkg";
  const ease = EASE[garment];
  // Pahang fronts close with buttons; moden backs get a zip down the middle.
  const extra: Part[] = front
    ? garment === "kurung_pahang"
      ? [c(BUTTON_STAND, `${fmtIn(BUTTON_STAND)} button stand`, true)]
      : []
    : garment === "kurung_moden"
      ? [c(SEAM, `${fmtIn(SEAM)} zip seam`)]
      : [];
  const neckDepth = front
    ? c(FRONT_NECK, `${fmtIn(FRONT_NECK)} front neck`, true)
    : c(BACK_NECK, `${fmtIn(BACK_NECK)} back neck`, true);

  const marks: Mark[] = [
    mark("Hem (labuh)",
      [meas(ctx, "lb_baju"), seam(), hem()],
      [q(ctx, "punggung", ease.punggung), seam(), flare(), ...extra]),
    mark("Waist",
      [meas(ctx, bp), seam()],
      [q(ctx, "pinggang", ease.pinggang), seam(), ...extra]),
    mark("Bust",
      [meas(ctx, "bahu_mercu"), seam()],
      [q(ctx, "dada", ease.dada), seam(), ...extra]),
    mark("Hip",
      [meas(ctx, bp), meas(ctx, "pi_pu"), seam()],
      [q(ctx, "punggung", ease.punggung), seam(), ...extra]),
    mark("Shoulder",
      [],
      [meas(ctx, "bahu", { div: 2 }), ...extra]),
    mark("Neck",
      [neckDepth, c(NECKLINE, `${fmtIn(NECKLINE)} neckline`)],
      [meas(ctx, "leher", { div: 6, assumed: true }), ...extra]),
  ];

  const notes: string[] = [];
  if (front) {
    if (garment === "kurung_moden") {
      const mm = ctx.m.m_m;
      if (mm != null && !Number.isNaN(mm)) {
        notes.push(`Bust point: ${fmtIn(mm / 2)} from the fold`);
      }
    } else {
      const bd = ctx.m.bukaan_depan;
      if (bd != null && !Number.isNaN(bd)) {
        notes.push(`About ${Math.floor(bd / 1.5)} buttons (Bukaan depan ÷ 1½)`);
      }
      notes.push("No bust dart");
    }
    notes.push(`Neck facing: ${fmtIn(NECK_FACING)} wide (default), following the neckline`);
  } else if (garment === "kurung_moden") {
    const bl = ctx.m.bukaan_blkg;
    if (bl != null && !Number.isNaN(bl)) {
      notes.push(`Zip length: ${fmtIn(bl)} (Bukaan blkg)`);
    }
  }

  const cut = front
    ? garment === "kurung_moden"
      ? "On the fold: one full front"
      : "Two halves, open front (button stand added)"
    : garment === "kurung_moden"
      ? "Two halves on the open edges, zip down the middle"
      : "On the fold: one full back";

  return { key: which, name: front ? "Baju front" : "Baju back", cut, marks, notes };
}

function sleevePiece(ctx: Ctx): Piece {
  const marks: Mark[] = [
    mark("Hem",
      [meas(ctx, "lb_tgn"), join(), hem()],
      [meas(ctx, "per_tgn", { div: 2 }),
        c(WRIST_EASE, `ease ${fmtIn(WRIST_EASE)}`, true),
        join()]),
    mark("Elbow",
      [meas(ctx, "lb_tgn", { mul: ELBOW_AT, assumed: true })],
      [meas(ctx, "siku", { div: 2 }),
        c(SLEEVE_EASE, `ease ${fmtIn(SLEEVE_EASE)}`, true),
        join()]),
    mark("Upper arm (cap)",
      [meas(ctx, "lengan", { div: 3, assumed: true })],
      [meas(ctx, "lengan", { div: 2 }),
        c(SLEEVE_EASE, `ease ${fmtIn(SLEEVE_EASE)}`, true),
        join()]),
  ];
  return {
    key: "sleeve",
    name: "Sleeve (×2)",
    cut: "Fabric folded: cut both sleeves together, centre line on a fold. Widths are half the sleeve, from its centre line",
    marks,
    notes: [],
  };
}

function kainPiece(ctx: Ctx, garment: Garment, which: "kain_front" | "kain_back"): Piece {
  const ease = EASE[garment];
  const marks: Mark[] = [
    mark("Hem",
      [meas(ctx, "lb_kain"), seam(), hem()],
      [q(ctx, "punggung", ease.punggung), seam(), flare()]),
    mark("Hip",
      [meas(ctx, "pi_pu"), seam()],
      [q(ctx, "punggung", ease.punggung), seam()]),
    mark("Waist",
      [],
      [q(ctx, "ping_kain", ease.pinggang), seam()]),
  ];
  return {
    key: which,
    name: which === "kain_front" ? "Kain front" : "Kain back",
    cut: "On the fold",
    marks,
    notes: which === "kain_back" ? ["Zip in the side seam"] : [],
  };
}

export function markingSheet(m: MeasurementValues, garment: Garment): MarkingSheet {
  const ctx: Ctx = { m, used: new Set() };
  const pieces: Piece[] = [
    bajuPiece(ctx, garment, "front"),
    bajuPiece(ctx, garment, "back"),
    sleevePiece(ctx),
    kainPiece(ctx, garment, "kain_front"),
    kainPiece(ctx, garment, "kain_back"),
  ];
  const missing = MEASUREMENTS.filter(
    (f) => ctx.used.has(f.key) && (m[f.key] == null || Number.isNaN(m[f.key] as number))
  ).map((f) => f.label);
  return { garment, pieces, missing };
}

// The fabric is folded in two, so half the width minus the fold loss is what
// each piece has to fit into. A sleeve's centre line sits on a fold, so its
// widths are already half widths — it fits like any other piece.
export function tooWide(sheet: MarkingSheet, fabricWidthIn: number): string[] {
  const usable = fabricWidthIn / 2 - 0.5;
  const messages: string[] = [];
  for (const piece of sheet.pieces) {
    const across = piece.marks
      .map((mk) => mk.across)
      .filter((a): a is number => a != null);
    if (across.length === 0) continue;
    const needed = Math.max(...across);
    if (needed > usable) {
      messages.push(
        `${piece.name} needs ${fmtIn(needed)} but the folded fabric is ${fmtIn(usable)}: open the fabric or use 60".`
      );
    }
  }
  return messages;
}
