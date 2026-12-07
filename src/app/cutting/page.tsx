"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { getSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { fabricNeeded, type FabricWidth } from "@/lib/fabric";
import {
  markingSheet,
  tooWide,
  fmtIn,
  type Garment,
  type Mark,
  type Piece,
} from "@/lib/marking";
import { toDisplay, type Unit } from "@/lib/measurements";
import { fmtDate } from "@/lib/dates";
import type { Customer, MeasurementSet } from "@/lib/types";

const WIDTH_OPTIONS: { value: FabricWidth; label: string }[] = [
  { value: "45", label: '45"' },
  { value: "60", label: '60"' },
  { value: "other", label: "Other" },
];

const GARMENTS: { value: Garment; label: string }[] = [
  { value: "kurung_moden", label: "Kurung moden" },
  { value: "kurung_pahang", label: "Kurung Pahang" },
];

const UNIT_STORAGE_KEY = "ukur-unit";

const checkBadge =
  "shrink-0 px-2 py-0.5 rounded-full text-xs font-semibold bg-plum-soft text-muted";

type Point = { x: number; y: number };

// The half-piece outline as an SVG path: x = across from the centre edge,
// y = down from the top line, in inches. Null when a mark has no number.
function pieceOutline(piece: Piece): { d: string; dots: Point[] } | null {
  if (piece.marks.some((mk) => mk.down == null || mk.across == null)) return null;
  const m = (name: string) => {
    const mk = piece.marks.find((x) => x.name === name);
    if (!mk) throw new Error(`mark ${name} missing on ${piece.key}`);
    return mk as Mark & { down: number; across: number };
  };

  if (piece.key === "front" || piece.key === "back") {
    const neck = m("Neck");
    const shoulder = m("Shoulder");
    const bust = m("Bust");
    const waist = m("Waist");
    const hip = m("Hip");
    const hem = m("Hem (labuh)");
    const d = [
      `M 0 ${neck.down}`,
      `Q ${neck.across} ${neck.down} ${neck.across} 0`,
      `L ${shoulder.across} 0`,
      `L ${bust.across} ${bust.down}`,
      `L ${waist.across} ${waist.down}`,
      `L ${hip.across} ${hip.down}`,
      `L ${hem.across} ${hem.down}`,
      `L 0 ${hem.down}`,
      "Z",
    ].join(" ");
    const dots = [
      { x: 0, y: neck.down },
      { x: neck.across, y: 0 },
      { x: shoulder.across, y: 0 },
      { x: bust.across, y: bust.down },
      { x: waist.across, y: waist.down },
      { x: hip.across, y: hip.down },
      { x: hem.across, y: hem.down },
      { x: 0, y: hem.down },
    ];
    return { d, dots };
  }

  if (piece.key === "sleeve") {
    const cap = m("Upper arm (cap)");
    const elbow = m("Elbow");
    const hem = m("Hem");
    const d = [
      "M 0 0",
      `Q ${cap.across} 0 ${cap.across} ${cap.down}`,
      `L ${elbow.across} ${elbow.down}`,
      `L ${hem.across} ${hem.down}`,
      `L 0 ${hem.down}`,
      "Z",
    ].join(" ");
    const dots = [
      { x: 0, y: 0 },
      { x: cap.across, y: cap.down },
      { x: elbow.across, y: elbow.down },
      { x: hem.across, y: hem.down },
      { x: 0, y: hem.down },
    ];
    return { d, dots };
  }

  const waist = m("Waist");
  const hip = m("Hip");
  const hem = m("Hem");
  const d = [
    "M 0 0",
    `L ${waist.across} ${waist.down}`,
    `L ${hip.across} ${hip.down}`,
    `L ${hem.across} ${hem.down}`,
    `L 0 ${hem.down}`,
    "Z",
  ].join(" ");
  const dots = [
    { x: 0, y: 0 },
    { x: waist.across, y: waist.down },
    { x: hip.across, y: hip.down },
    { x: hem.across, y: hem.down },
    { x: 0, y: hem.down },
  ];
  return { d, dots };
}

function centreEdgeLabel(piece: Piece): string {
  if (piece.key === "sleeve") return "Centre line";
  if (piece.cut.startsWith("On the fold")) return "Fold";
  return piece.key === "back" ? "Centre back (zip)" : "Centre front (buttons)";
}

// The drawing of one half piece, next to its centre edge. Only drawn when
// every mark of the piece has numbers.
function PieceDrawing({ piece }: { piece: Piece }) {
  const outline = pieceOutline(piece);
  if (!outline) return null;
  const { d, dots } = outline;
  const maxX = Math.max(...dots.map((p) => p.x));
  const maxY = Math.max(...dots.map((p) => p.y));
  // 1 inch of padding on every side; the drawing is capped at 240 px tall,
  // so inches → px is this scale.
  const scale = 240 / (maxY + 2);
  return (
    <div className="mt-3">
      <svg
        viewBox={`-1 -1 ${maxX + 2} ${maxY + 2}`}
        role="img"
        aria-label={`${piece.name} shape`}
        className="block mx-auto w-full h-auto max-h-[240px]"
      >
        <path
          d={d}
          className="fill-plum-soft stroke-plum"
          strokeWidth={2}
          vectorEffect="non-scaling-stroke"
          strokeLinejoin="round"
        />
        <line
          x1={0}
          y1={-0.5}
          x2={0}
          y2={maxY + 0.5}
          className="stroke-muted"
          strokeWidth={1.5 / scale}
          strokeDasharray={`${5 / scale} ${4 / scale}`}
        />
        {dots.map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r={2.5 / scale} className="fill-plum" />
        ))}
        <text
          x={1.5}
          y={maxY / 2}
          textAnchor="middle"
          transform={`rotate(-90 1.5 ${maxY / 2})`}
          fontSize={10 / scale}
          className="fill-muted"
        >
          {centreEdgeLabel(piece)}
        </text>
      </svg>
      <p className="text-[13px] text-muted text-center mt-1">
        Shape is a guide; the marks are the numbers.
      </p>
    </div>
  );
}

// useSearchParams() is runtime-only, so the page streams in after prerender.
export default function CuttingPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-3xl px-4 py-5 text-muted">Loading…</div>}>
      <Cutting />
    </Suspense>
  );
}

function Cutting() {
  const searchParams = useSearchParams();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [customerId, setCustomerId] = useState(() => searchParams.get("customer") ?? "");
  const [garment, setGarment] = useState<Garment>(() =>
    searchParams.get("garment") === "kurung_pahang" ? "kurung_pahang" : "kurung_moden"
  );
  const [width, setWidth] = useState<FabricWidth>("45");
  const [otherWidth, setOtherWidth] = useState("");
  const [motif, setMotif] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Newest measurement set of the picked customer.
  const [set, setSet] = useState<MeasurementSet | null>(null);
  const [loadingSet, setLoadingSet] = useState(false);

  // in/cm choice: stored in localStorage, read after mount (SSR-safe).
  const [unit, setUnit] = useState<Unit>("in");

  useEffect(() => {
    const saved = window.localStorage.getItem(UNIT_STORAGE_KEY);
    if (saved === "cm" || saved === "in") setUnit(saved);
  }, []);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setLoading(false);
      return;
    }
    void (async () => {
      const { data, error } = await supabase.from("customers").select("*").order("name");
      if (error) setError(error.message);
      else setCustomers((data as Customer[]) ?? []);
      setLoading(false);
    })();
  }, []);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !customerId) {
      setSet(null);
      setLoadingSet(false);
      return;
    }
    setLoadingSet(true);
    let cancelled = false;
    void (async () => {
      const { data, error } = await supabase
        .from("measurement_sets")
        .select("*")
        .eq("customer_id", customerId)
        .order("taken_at", { ascending: false })
        .limit(1);
      if (cancelled) return;
      setLoadingSet(false);
      if (error) setError(error.message);
      else setSet((data as MeasurementSet[])[0] ?? null);
    })();
    return () => {
      cancelled = true;
    };
  }, [customerId]);

  const result = fabricNeeded(width, motif);

  const sheet = useMemo(
    () => (set ? markingSheet(set.values ?? {}, garment) : null),
    [set, garment]
  );

  const typedWidth = Number(otherWidth.trim());
  const knownWidth =
    width === "45"
      ? 45
      : width === "60"
        ? 60
        : width === "other" &&
            otherWidth.trim() !== "" &&
            !Number.isNaN(typedWidth) &&
            typedWidth > 0
          ? typedWidth
          : null;

  const tooWideMessages = useMemo(
    () => (sheet && knownWidth != null ? tooWide(sheet, knownWidth) : []),
    [sheet, knownWidth]
  );

  // Inches by default; cm from the saved unit choice.
  const num = (n: number | null): string =>
    n == null ? "—" : unit === "cm" ? `${toDisplay(n, "cm")} cm` : `${fmtIn(n)}"`;

  if (!isSupabaseConfigured) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-5">
        <p className="text-sm text-late bg-late-soft border border-line rounded-2xl p-4">
          Supabase is not configured. Add keys to <code>.env.local</code>.
        </p>
      </div>
    );
  }

  if (loading) {
    return <div className="mx-auto max-w-3xl px-4 py-5 text-muted">Loading…</div>;
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-5">
      <h1 className="text-[28px] leading-tight font-extrabold tracking-tight">Cutting</h1>
      <div className="tape w-40 mt-2" aria-hidden="true" />
      <p className="text-[13px] font-medium text-muted mt-2">
        Marks for each piece and how much fabric to bring.
      </p>

      {error && <p className="text-sm text-rush mt-4">{error}</p>}

      <div className="mt-5">
        <label
          htmlFor="customer"
          className="block text-[13px] font-medium text-muted mb-1.5"
        >
          Customer
        </label>
        <select
          id="customer"
          value={customerId}
          onChange={(e) => setCustomerId(e.target.value)}
          className="h-[52px] w-full rounded-xl border-[1.5px] border-line bg-card px-4 text-base font-medium focus:border-plum outline-none focus-visible:ring-2 focus-visible:ring-plum/30"
        >
          <option value="">No customer (fabric only)</option>
          {customers.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-5">
        <p className="text-[13px] font-medium text-muted mb-1.5">Garment</p>
        <div className="flex flex-wrap gap-2">
          {GARMENTS.map((g) => {
            const selected = garment === g.value;
            return (
              <button
                key={g.value}
                type="button"
                onClick={() => setGarment(g.value)}
                aria-pressed={selected}
                className={`h-11 px-4 rounded-full text-sm font-semibold ${
                  selected
                    ? "bg-plum-soft text-plum"
                    : "border border-line-strong bg-card text-ink"
                }`}
              >
                {g.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-5">
        <p className="text-[13px] font-medium text-muted mb-1.5">Fabric width</p>
        <div className="grid grid-cols-3 gap-3">
          {WIDTH_OPTIONS.map((option) => {
            const selected = width === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => setWidth(option.value)}
                aria-pressed={selected}
                className={`h-[52px] rounded-[14px] text-base font-semibold ${
                  selected
                    ? "bg-plum-soft text-plum"
                    : "border border-line-strong bg-card text-ink"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
        {width === "other" && (
          <div className="mt-3 space-y-1.5">
            <label htmlFor="other-width" className="block text-[13px] font-medium text-muted">
              Fabric width (inches)
            </label>
            <input
              id="other-width"
              type="text"
              inputMode="decimal"
              value={otherWidth}
              onChange={(e) => setOtherWidth(e.target.value)}
              placeholder="e.g. 48"
              className="h-[52px] w-full rounded-xl border-[1.5px] border-line px-4 text-base font-medium focus:border-plum outline-none focus-visible:ring-2 focus-visible:ring-plum/30"
            />
          </div>
        )}
      </div>

      <label className="mt-5 flex min-h-[52px] items-center gap-3 bg-card border border-line rounded-2xl px-4 py-3">
        <input
          type="checkbox"
          checked={motif}
          onChange={(e) => setMotif(e.target.checked)}
          className="h-6 w-6 accent-plum"
        />
        <span className="text-base font-medium">Motif to follow</span>
      </label>

      <div className="bg-card border border-line rounded-2xl p-4 mt-5">
        <p className="text-[28px] leading-tight font-extrabold tabular-nums">
          {result.metres === null ? "Ask Mum" : `${result.metres} m`}
        </p>
        <p className="text-[13px] font-medium text-muted mt-1">{result.reason}</p>
        {tooWideMessages.map((msg) => (
          <p key={msg} className="flex items-start gap-2 mt-2 first:mt-3">
            <span className="shrink-0 px-2 py-0.5 rounded-full text-xs font-semibold bg-rush-soft text-rush">
              Too wide
            </span>
            <span className="text-[13px] font-medium text-rush">{msg}</span>
          </p>
        ))}
      </div>

      {customerId && (
        <section className="mt-6">
          <h2 className="text-lg font-bold">Marking sheet</h2>
          {loadingSet ? (
            <p className="text-muted mt-3">Loading…</p>
          ) : !set ? (
            <div className="bg-card border border-line rounded-2xl p-4 mt-3">
              <p className="text-sm font-semibold">No measurements yet.</p>
              <Link
                href={`/customers/${customerId}`}
                className="mt-2 inline-flex items-center h-11 text-sm font-semibold text-plum"
              >
                Take measurements ›
              </Link>
            </div>
          ) : (
            <div className="mt-3">
              <p className="text-[13px] font-medium text-muted">
                Measured {fmtDate(set.taken_at)} · numbers in{" "}
                {unit === "cm" ? "cm" : "inches"}, allowances already added (¾ seam, 1 hem)
              </p>

              {sheet && sheet.missing.length > 0 && (
                <div className="mt-3 rounded-2xl bg-late-soft border border-line px-4 py-3.5">
                  <p className="text-sm text-late">
                    Missing: {sheet.missing.join(", ")}. Marks that need them are blank.
                  </p>
                  <Link
                    href={`/customers/${customerId}`}
                    className="mt-2 inline-flex items-center h-11 text-sm font-semibold text-plum"
                  >
                    Add them ›
                  </Link>
                </div>
              )}

              <p className="flex items-start gap-2 text-[13px] font-medium text-muted mt-3">
                <span className={checkBadge}>Check</span>
                <span>
                  = a starting value (ease, neck, flare, sleeve cap). Check it against your
                  own pattern the first time.
                </span>
              </p>

              {sheet &&
                sheet.pieces.map((piece) => (
                  <div key={piece.key} className="bg-card border border-line rounded-2xl p-4 mt-3">
                    <p className="font-bold">{piece.name}</p>
                    <p className="text-[13px] font-medium text-muted mt-0.5">{piece.cut}</p>
                    <PieceDrawing piece={piece} />
                    <div className="divide-y divide-line mt-3">
                      {piece.marks.map((mk) => (
                        <div key={mk.name} className="py-2.5 first:pt-0 last:pb-0">
                          <div className="flex items-center justify-between gap-3">
                            <p className="flex items-center gap-2 min-w-0 font-bold">
                              <span className="truncate">{mk.name}</span>
                              {mk.assumed && <span className={checkBadge}>Check</span>}
                            </p>
                            <p className="shrink-0 text-sm font-medium tabular-nums">
                              ↓ {num(mk.down)} · → {num(mk.across)}
                            </p>
                          </div>
                          <p className="text-[13px] text-muted mt-1 break-words">↓ {mk.downHow}</p>
                          <p className="text-[13px] text-muted break-words">→ {mk.acrossHow}</p>
                        </div>
                      ))}
                    </div>
                    {piece.notes.length > 0 && (
                      <ul className="mt-3 space-y-1 list-disc pl-4">
                        {piece.notes.map((note) => (
                          <li key={note} className="text-[13px] text-muted">
                            {note}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
