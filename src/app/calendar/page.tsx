"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { getSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { ACTIVE_STATUSES, customerName, type Order } from "@/lib/orders";

type CalendarRow = Omit<Order, "customers"> & {
  customers?: { name: string } | { name: string }[] | null;
};

type DayCell = {
  iso: string;
  day: number;
  inMonth: boolean;
  fittings: CalendarRow[];
  dues: CalendarRow[];
  full: boolean;
  isToday: boolean;
};

// She sews max 1 piece a day: a day with an order due is full.
function buildMonth(year: number, month: number, orders: CalendarRow[], todayIso: string): DayCell[] {
  const first = new Date(year, month, 1);
  const startOffset = (first.getDay() + 6) % 7; // Monday-first grid
  const cells: DayCell[] = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(year, month, 1 - startOffset + i);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const fittings = orders.filter((o) => o.fitting_date === iso);
    const dues = orders.filter((o) => o.due_date === iso);
    cells.push({
      iso,
      day: d.getDate(),
      inMonth: d.getMonth() === month,
      fittings,
      dues,
      full: dues.length > 0,
      isToday: iso === todayIso,
    });
  }
  return cells;
}

export default function CalendarPage() {
  const [orders, setOrders] = useState<CalendarRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cursor, setCursor] = useState<{ y: number; m: number } | null>(null);
  const [todayIso, setTodayIso] = useState<string | null>(null);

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
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-[28px] leading-tight font-extrabold tracking-tight">Calendar</h1>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => shiftMonth(-1)}
            aria-label="Previous month"
            className="h-11 w-11 rounded-full border border-line-strong bg-card text-ink text-lg font-semibold"
          >
            ‹
          </button>
          <p className="text-[15px] font-bold min-w-[120px] text-center" aria-live="polite">
            {monthLabel}
          </p>
          <button
            onClick={() => shiftMonth(1)}
            aria-label="Next month"
            className="h-11 w-11 rounded-full border border-line-strong bg-card text-ink text-lg font-semibold"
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
              return (
                <div
                  key={c.iso}
                  aria-label={`${c.iso}${c.full ? ", full" : ""}${
                    c.fittings.length ? `, fitting ${customerName(c.fittings[0])}` : ""
                  }`}
                  className={`rounded-lg min-h-[56px] p-1 text-left ${
                    !c.inMonth
                      ? "opacity-40"
                      : c.full
                        ? "bg-plum-soft"
                        : c.fittings.length > 0
                          ? "bg-tape-soft"
                          : "bg-card border border-line"
                  }`}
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
                  {c.dues.length > 0 && (
                    <p className="text-[10px] font-bold text-plum truncate leading-tight">
                      {customerName(c.dues[0])}
                      {c.dues.length > 1 && ` +${c.dues.length - 1}`}
                    </p>
                  )}
                  {c.fittings.length > 0 && (
                    <p className="text-[10px] font-medium text-muted truncate leading-tight">
                      Fit: {customerName(c.fittings[0])}
                      {c.fittings.length > 1 && ` +${c.fittings.length - 1}`}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-x-4 gap-y-1 mt-3">
            <p className="text-[12px] font-medium text-muted">
              <span className="inline-block h-2.5 w-2.5 rounded-sm bg-plum-soft align-middle mr-1" />
              Full (1 due)
            </p>
            <p className="text-[12px] font-medium text-muted">
              <span className="inline-block h-2.5 w-2.5 rounded-sm bg-tape-soft border border-line align-middle mr-1" />
              Fitting day
            </p>
          </div>

          {hasEventsInMonth(cells) && (
            <section className="mt-6">
              <h2 className="text-lg font-bold">This month</h2>
              <ul className="divide-y divide-line bg-card border border-line rounded-2xl mt-2">
                {cells
                  .filter((c) => c.inMonth)
                  .flatMap((c) => [
                    ...c.dues.map((o) => ({ o, day: c.iso, kind: "Due" as const })),
                    ...c.fittings
                      .filter((o) => o.due_date !== c.iso)
                      .map((o) => ({ o, day: c.iso, kind: "Fitting" as const })),
                  ])
                  .sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : a.kind === "Due" ? -1 : 1))
                  .map((e, i) => (
                    <li key={`${e.o.id}-${e.kind}-${i}`} className="px-4 py-3.5">
                      <Link href="/orders" className="flex items-center justify-between gap-3 min-w-0">
                        <div className="min-w-0">
                          <p className="font-medium truncate">
                            {customerName(e.o)}
                            {e.o.rush && (
                              <span className="ml-2 px-2 py-0.5 rounded-full text-xs font-semibold bg-rush-soft text-rush">
                                Rush
                              </span>
                            )}
                          </p>
                          <p className="text-sm text-muted">
                            {e.kind} ·{" "}
                            {new Intl.DateTimeFormat("en-MY", {
                              weekday: "short",
                              day: "numeric",
                              month: "short",
                            }).format(localDate(e.day))}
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
  return cells.some((c) => c.inMonth && (c.fittings.length > 0 || c.dues.length > 0));
}

function localDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}
