"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { getSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { ACTIVE_STATUSES, customerName, type Order } from "@/lib/orders";
import { GARMENT_LABELS } from "@/lib/pricing";
import { fmtDate, daysLeftLabel } from "@/lib/dates";

type CalendarRow = Omit<Order, "customers"> & {
  customers?: { name: string } | { name: string }[] | null;
};

// The phase an entry is in, from the order's stage and dates.
type Phase = "Fitting" | "Due" | "Ready" | "Late";

type DayEvent = {
  order: CalendarRow;
  kind: "fitting" | "due";
  phase: Phase;
};

type DayCell = {
  iso: string;
  day: number;
  inMonth: boolean;
  events: DayEvent[];
  isToday: boolean;
};

// Chip and badge share the phase colours; chips are tiny calendar rows,
// badges are the pill form with words (DESIGN.md "Badge").
const CHIP_CLASSES: Record<Phase, string> = {
  Fitting: "bg-tape-soft text-ink",
  Due: "bg-plum-soft text-plum",
  Ready: "bg-ok-soft text-ok",
  Late: "bg-late-soft text-late",
};

const BADGE_CLASSES: Record<Phase, string> = {
  Fitting: "bg-tape-soft text-ink",
  Due: "bg-plum-soft text-plum",
  Ready: "bg-ok-soft text-ok",
  Late: "bg-late-soft text-late",
};

// Legend swatches need a border in the phase colour to be readable against
// the soft backgrounds (DESIGN.md "Swatch").
const LEGEND_SWATCH_CLASSES: Record<Phase, string> = {
  Fitting: "border border-ink/40 bg-tape-soft",
  Due: "border border-plum bg-plum-soft",
  Ready: "border border-ok bg-ok-soft",
  Late: "border border-late bg-late-soft",
};

function phaseOf(order: CalendarRow, kind: "fitting" | "due", iso: string, todayIso: string): Phase {
  if (kind === "fitting") return "Fitting";
  if (order.status === "ready") return "Ready";
  if (iso < todayIso) return "Late";
  return "Due";
}

function firstName(order: CalendarRow): string {
  const name = customerName(order).trim();
  return name ? name.split(/\s+/)[0] : "?";
}

function buildMonth(year: number, month: number, orders: CalendarRow[], todayIso: string): DayCell[] {
  const first = new Date(year, month, 1);
  const startOffset = (first.getDay() + 6) % 7; // Monday-first grid
  const cells: DayCell[] = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(year, month, 1 - startOffset + i);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const events: DayEvent[] = [];
    for (const o of orders) {
      if (o.fitting_date === iso) {
        events.push({ order: o, kind: "fitting", phase: phaseOf(o, "fitting", iso, todayIso) });
      }
      if (o.due_date === iso) {
        events.push({ order: o, kind: "due", phase: phaseOf(o, "due", iso, todayIso) });
      }
    }
    // Due entries first, like Google Calendar ordering by all-day importance.
    events.sort((a, b) => (a.kind === b.kind ? 0 : a.kind === "due" ? -1 : 1));
    cells.push({
      iso,
      day: d.getDate(),
      inMonth: d.getMonth() === month,
      events,
      isToday: iso === todayIso,
    });
  }
  // A trailing week can be entirely next-month days (e.g. 4–10 Jan under
  // December) — drop it so the grid ends at the month's own days.
  while (cells.length >= 7 && cells.slice(-7).every((c) => !c.inMonth)) {
    cells.length -= 7;
  }
  return cells;
}

function localDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export default function CalendarPage() {
  const [orders, setOrders] = useState<CalendarRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cursor, setCursor] = useState<{ y: number; m: number } | null>(null);
  const [todayIso, setTodayIso] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      const now = new Date();
      setTodayIso(
        `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`
      );
      setCursor({ y: now.getFullYear(), m: now.getMonth() });
    }, 0);
    return () => clearTimeout(t);
  }, []);

  // Today is selected on load, and again whenever today is in the shown month.
  useEffect(() => {
    if (!cursor || !todayIso) return;
    const inMonth = todayIso.startsWith(`${cursor.y}-${String(cursor.m + 1).padStart(2, "0")}`);
    setSelected(inMonth ? todayIso : null);
  }, [cursor, todayIso]);

  useEffect(() => {
    void (async () => {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) {
        setLoading(false);
        return;
      }
      const { data, error } = await supabase
        .from("orders")
        .select("*, customers(name)")
        .in("status", ACTIVE_STATUSES);
      if (error) setError(error.message);
      else setOrders((data as CalendarRow[]) ?? []);
      setLoading(false);
    })();
  }, []);

  const cells = useMemo(
    () => (cursor && todayIso ? buildMonth(cursor.y, cursor.m, orders, todayIso) : []),
    [cursor, orders, todayIso]
  );

  const selectedCell = selected ? cells.find((c) => c.iso === selected) : undefined;

  function shiftMonth(delta: number) {
    setCursor((c) => {
      if (!c) return c;
      const d = new Date(c.y, c.m + delta, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });
  }

  const monthLabel = cursor
    ? new Intl.DateTimeFormat("en-MY", { month: "long", year: "numeric" }).format(
        new Date(cursor.y, cursor.m, 1)
      )
    : "";

  if (!isSupabaseConfigured) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-5">
        <h1 className="text-[28px] leading-tight font-extrabold tracking-tight">Calendar</h1>
        <p className="text-sm text-late bg-late-soft border border-line rounded-2xl p-4 mt-4">
          Supabase is not configured. Add keys to <code>.env.local</code>.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-5 pb-24">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-[28px] leading-tight font-extrabold tracking-tight">Calendar</h1>
        <div className="flex items-center gap-1 min-w-0">
          <button
            onClick={() => shiftMonth(-1)}
            aria-label="Previous month"
            className="h-11 w-11 shrink-0 rounded-full border border-line-strong bg-card text-ink text-lg font-semibold"
          >
            ‹
          </button>
          <p className="text-[15px] font-bold truncate min-w-0 flex-1 text-center" aria-live="polite">
            {monthLabel}
          </p>
          <button
            onClick={() => shiftMonth(1)}
            aria-label="Next month"
            className="h-11 w-11 shrink-0 rounded-full border border-line-strong bg-card text-ink text-lg font-semibold"
          >
            ›
          </button>
        </div>
      </div>
      <div className="tape w-40 mt-2" aria-hidden="true" />

      {error && <p className="text-sm text-rush mt-4">{error}</p>}

      {loading ? (
        <p className="text-muted mt-5">Loading…</p>
      ) : (
        <>
          <div className="mt-4 grid grid-cols-7 text-center">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
              <p key={d} className="text-[11px] font-semibold text-muted py-1">
                {d}
              </p>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {cells.map((c) => {
              const shown = c.events.slice(0, 2);
              const hiddenCount = c.events.length - shown.length;
              return (
                <button
                  key={c.iso}
                  onClick={() => setSelected(c.iso)}
                  aria-label={`${fmtDate(c.iso)}: ${c.events.length} ${
                    c.events.length === 1 ? "item" : "items"
                  }`}
                  className={`min-w-0 min-h-[56px] rounded-lg p-1 text-left align-top ${
                    c.inMonth ? "bg-card border border-line" : "opacity-40 bg-card border border-line"
                  } ${selected === c.iso ? "ring-2 ring-plum" : ""}`}
                >
                  <p
                    className={`text-[11px] font-semibold tabular-nums ${
                      c.isToday
                        ? "inline-flex h-5 w-5 items-center justify-center rounded-full bg-plum text-white"
                        : c.inMonth
                          ? "text-ink"
                          : "text-muted"
                    }`}
                  >
                    {c.day}
                  </p>
                  <span className="block">
                    {shown.map((e, i) => (
                      <span
                        key={`${e.order.id}-${e.kind}-${i}`}
                        className={`block w-full truncate text-[10px] font-semibold rounded px-1 leading-tight ${
                          CHIP_CLASSES[e.phase]
                        } ${e.order.rush ? "border-l-2 border-rush" : ""}`}
                      >
                        {firstName(e.order)}
                      </span>
                    ))}
                    {hiddenCount > 0 && (
                      <span className="block w-full truncate text-[10px] font-semibold text-muted px-1 leading-tight">
                        +{hiddenCount}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-x-4 gap-y-1 mt-3">
            {(["Fitting", "Due", "Ready", "Late"] as const).map((p) => (
              <p key={p} className="text-[12px] font-medium text-muted">
                <span
                  className={`inline-block h-3 w-3 rounded-[4px] align-middle mr-1 ${LEGEND_SWATCH_CLASSES[p]}`}
                />
                {p}
              </p>
            ))}
            <p className="text-[12px] font-medium text-muted">
              <span className="inline-block h-3 w-3 rounded-[4px] bg-rush align-middle mr-1" />
              Rush
            </p>
          </div>

          {selectedCell && (
            <section className="mt-6" aria-label="Selected day">
              <h2 className="text-lg font-bold">
                {new Intl.DateTimeFormat("en-MY", { weekday: "long" }).format(localDate(selectedCell.iso))}{" "}
                {fmtDate(selectedCell.iso)}
              </h2>
              <ul className="divide-y divide-line bg-card border border-line rounded-2xl mt-2">
                {selectedCell.events.map((e, i) => {
                  const days = e.order.due_date
                    ? daysLeftLabel(e.order.due_date, todayIso ?? "")
                    : null;
                  return (
                    <li key={`${e.order.id}-${e.kind}-${i}`} className="px-4 py-3.5">
                      <Link href={`/orders/${e.order.id}`} className="flex items-center justify-between gap-3 min-w-0">
                        <div className="min-w-0">
                          <p className="font-medium truncate">
                            {customerName(e.order)}
                            <span
                              className={`ml-2 px-2 py-0.5 rounded-full text-xs font-semibold ${BADGE_CLASSES[e.phase]}`}
                            >
                              {e.phase}
                            </span>
                            {e.order.rush && (
                              <span className="ml-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-rush-soft text-rush">
                                Rush
                              </span>
                            )}
                          </p>
                          <p className="text-sm text-muted truncate">
                            {GARMENT_LABELS[e.order.garment_type]}
                            {days ? ` · ${days.text}` : ""}
                          </p>
                        </div>
                        <span className="shrink-0 text-sm text-plum font-semibold">›</span>
                      </Link>
                    </li>
                  );
                })}
                {selectedCell.events.length === 0 && (
                  <li className="px-4 py-3.5">
                    <p className="text-sm font-semibold">Nothing on this day.</p>
                    <Link
                      href="/orders"
                      className="inline-flex h-11 items-center px-4 mt-2 rounded-full border border-line-strong bg-card text-ink text-sm font-semibold"
                    >
                      New order
                    </Link>
                  </li>
                )}
              </ul>
            </section>
          )}

          {hasEventsInMonth(cells) && (
            <section className="mt-6">
              <h2 className="text-lg font-bold">This month</h2>
              <ul className="divide-y divide-line bg-card border border-line rounded-2xl mt-2">
                {cells
                  .filter((c) => c.inMonth)
                  .flatMap((c) =>
                    c.events.map((e) => ({ e, day: c.iso }))
                  )
                  .sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0))
                  .map(({ e, day }, i) => (
                    <li key={`${e.order.id}-${e.kind}-${i}`} className="px-4 py-3.5">
                      <Link href={`/orders/${e.order.id}`} className="flex items-center justify-between gap-3 min-w-0">
                        <div className="min-w-0">
                          <p className="font-medium truncate">
                            {customerName(e.order)}
                            {e.order.rush && (
                              <span className="ml-2 px-2 py-0.5 rounded-full text-xs font-semibold bg-rush-soft text-rush">
                                Rush
                              </span>
                            )}
                          </p>
                          <p className="text-sm text-muted">
                            {e.phase} · {fmtDate(day)}
                          </p>
                        </div>
                        <span className="shrink-0 text-sm text-plum font-semibold">›</span>
                      </Link>
                    </li>
                  ))}
              </ul>
            </section>
          )}

          {!hasEventsInMonth(cells) && !loading && (
            <div className="bg-card border border-line rounded-2xl p-4 mt-4">
              <p className="text-sm font-semibold">Nothing this month.</p>
              <p className="text-[13px] font-medium text-muted mt-1">
                Use ‹ and › to check other months.
              </p>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function hasEventsInMonth(cells: DayCell[]): boolean {
  return cells.some((c) => c.inMonth && c.events.length > 0);
}
