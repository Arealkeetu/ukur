"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";
import {
  ORDER_STATUSES,
  STATUS_LABELS,
  prioritySort,
  customerName,
  prevStatus,
  isActive,
  todayISO,
  type Order,
  type OrderStatus,
} from "@/lib/orders";
import { daysLeft, daysLeftLabel, fmtDate } from "@/lib/dates";
import { GARMENT_LABELS } from "@/lib/pricing";
import { waHref } from "@/lib/invoice";

type TodayRow = Omit<Order, "customers"> & {
  customers?:
    | { name: string; phone?: string | null }
    | { name: string; phone?: string | null }[]
    | null;
};

function rowPhone(row: TodayRow): string | null {
  const c = row.customers;
  if (!c) return null;
  return Array.isArray(c) ? (c[0]?.phone ?? null) : (c.phone ?? null);
}

// Why an order is on the Focus now list, worst first.
type Reason = "late" | "rush" | "due" | "fitting" | "ready";

const REASON_ORDER: Reason[] = ["late", "rush", "due", "fitting", "ready"];

const REASON_BADGE: Record<Reason, string> = {
  late: "bg-late-soft text-late",
  rush: "bg-rush-soft text-rush",
  due: "bg-plum-soft text-plum",
  fitting: "bg-plum-soft text-plum",
  ready: "bg-ok-soft text-ok",
};

function reasonFor(o: TodayRow, today: string): { reason: Reason; label: string } | null {
  const due = o.due_date;
  if (due) {
    const n = daysLeft(due, today);
    if (n < 0) return { reason: "late", label: daysLeftLabel(due, today).text };
    if (!o.rush && n <= 2) return { reason: "due", label: daysLeftLabel(due, today).text };
  }
  if (o.rush) return { reason: "rush", label: "Rush" };
  if (o.fitting_date && o.fitting_date === today) {
    return { reason: "fitting", label: "Fitting today" };
  }
  if (o.status === "ready") return { reason: "ready", label: "Ready to collect" };
  return null;
}

type FocusEntry = { order: TodayRow; reason: Reason; label: string };

export default function TodayPage() {
  const [orders, setOrders] = useState<TodayRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  // The stage just moved to, with 6 seconds to Undo (back to prevStatus).
  const [moved, setMoved] = useState<{ id: string; status: OrderStatus } | null>(null);
  // "Today" is only known in the browser (new Date() during prerender would freeze build time).
  const [today, setToday] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setToday(todayISO()), 0);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!moved) return;
    const t = setTimeout(() => setMoved(null), 6000);
    return () => clearTimeout(t);
  }, [moved]);

  async function fetchAll() {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setLoading(false);
      return;
    }
    const { data, error } = await supabase
      .from("orders")
      .select("*, customers(name, phone)");
    if (error) setError(error.message);
    else setOrders((data as Order[]) ?? []);
    setLoading(false);
  }

  useEffect(() => {
    void (async () => {
      await fetchAll();
    })();
  }, []);

  async function advance(order: TodayRow) {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    const idx = ORDER_STATUSES.indexOf(order.status);
    const next = ORDER_STATUSES[Math.min(idx + 1, ORDER_STATUSES.length - 1)];
    setBusyId(order.id);
    const { error } = await supabase
      .from("orders")
      .update({ status: next })
      .eq("id", order.id);
    setBusyId(null);
    if (error) {
      setError(error.message);
      return;
    }
    setMoved({ id: order.id, status: next });
    void fetchAll();
  }

  async function undo() {
    if (!moved) return;
    const prev = prevStatus(moved.status);
    const { id } = moved;
    setMoved(null);
    if (!prev) return;
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    const { error } = await supabase.from("orders").update({ status: prev }).eq("id", id);
    if (error) {
      setError(error.message);
      return;
    }
    void fetchAll();
  }

  if (!isSupabaseConfigured) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-5">
        <h1 className="text-[28px] leading-tight font-extrabold tracking-tight">Home</h1>
        <p className="text-sm text-late bg-late-soft border border-line rounded-2xl p-4 mt-4">
          Supabase is not configured. Add keys to <code>.env.local</code>.
        </p>
      </div>
    );
  }

  const active = orders.filter(isActive).sort(prioritySort);
  const todayOrders = today
    ? active.filter((o) => o.rush || (o.due_date !== null && o.due_date <= today))
    : [];

  const toSewCount = todayOrders.filter(
    (o) => o.status === "measured" || o.status === "cutting" || o.status === "sewing"
  ).length;
  const fittingsCount = todayOrders.filter((o) => o.status === "fitting").length;
  const readyCount = active.filter((o) => o.status === "ready").length;

  const focus: FocusEntry[] = [];
  if (today) {
    for (const o of active) {
      const r = reasonFor(o, today);
      if (r) focus.push({ order: o, ...r });
    }
    focus.sort((a, b) => {
      const ra = REASON_ORDER.indexOf(a.reason);
      const rb = REASON_ORDER.indexOf(b.reason);
      if (ra !== rb) return ra - rb;
      return prioritySort(a.order, b.order);
    });
  }
  const focusTop = focus.slice(0, 5);

  type UpcomingEntry = { order: TodayRow; date: string; kind: "Due" | "Fitting" };
  const upcoming: UpcomingEntry[] = [];
  if (today) {
    for (const o of active) {
      const dates: { date: string; kind: "Due" | "Fitting" }[] = [];
      if (o.due_date) {
        const n = daysLeft(o.due_date, today);
        if (n >= 0 && n <= 7) dates.push({ date: o.due_date, kind: "Due" });
      }
      if (o.fitting_date) {
        const n = daysLeft(o.fitting_date, today);
        if (n >= 0 && n <= 7) dates.push({ date: o.fitting_date, kind: "Fitting" });
      }
      if (dates.length > 0) {
        dates.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
        upcoming.push({ order: o, ...dates[0] });
      }
    }
    upcoming.sort((a, b) =>
      a.date < b.date ? -1 : a.date > b.date ? 1 : prioritySort(a.order, b.order)
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-5">
      <p className="text-[13px] font-medium text-muted">
        {today
          ? new Intl.DateTimeFormat("en-MY", {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
            }).format(new Date(`${today}T00:00:00`))
          : ""}
      </p>
      <h1 className="text-[28px] leading-tight font-extrabold tracking-tight">Home</h1>
      <div className="tape w-40 mt-2" aria-hidden="true" />

      {error && <p className="text-sm text-rush mt-4">{error}</p>}

      <section className="mt-5">
        <h2 className="text-lg font-bold">Focus now</h2>

        {moved && (
          <div className="bg-card border border-line rounded-2xl px-4 py-2.5 mt-3 flex items-center justify-between gap-3">
            <p className="text-sm font-medium">
              Moved to {STATUS_LABELS[moved.status]}
            </p>
            <button
              onClick={() => void undo()}
              className="h-11 px-4 rounded-full border border-line-strong bg-card text-ink text-sm font-semibold"
            >
              Undo
            </button>
          </div>
        )}

        {loading || !today ? (
          <p className="text-muted mt-3">Loading…</p>
        ) : focusTop.length === 0 ? (
          <div className="bg-card border border-line rounded-2xl p-4 mt-3">
            <p className="text-sm font-semibold">All clear. Nothing urgent.</p>
          </div>
        ) : (
          <ul className="divide-y divide-line bg-card border border-line rounded-2xl mt-3">
            {focusTop.map(({ order, reason, label }) => (
              <li key={order.id} className="px-4 py-3.5 flex items-center gap-3">
                <Link
                  href={`/orders/${order.id}`}
                  className="min-w-0 flex-1 flex items-center gap-2"
                >
                  <span className="min-w-0 flex-1">
                    <span className="font-medium truncate flex items-center gap-2">
                      <span className="truncate min-w-0">{customerName(order)}</span>
                      <span
                        className={`shrink-0 px-2 py-0.5 rounded-full text-xs font-semibold ${REASON_BADGE[reason]}`}
                      >
                        {label}
                      </span>
                    </span>
                    <span className="text-sm text-muted truncate block">
                      {GARMENT_LABELS[order.garment_type]}
                    </span>
                  </span>
                  <span className="text-muted shrink-0" aria-hidden="true">
                    ›
                  </span>
                </Link>
                <span className="flex flex-col gap-2 items-end shrink-0">
                  <button
                    onClick={() => void advance(order)}
                    disabled={busyId === order.id}
                    className="h-11 px-4 rounded-full border border-line-strong bg-card text-ink text-sm font-semibold disabled:opacity-50"
                  >
                    {busyId === order.id ? "Saving…" : "Next"}
                  </button>
                  {order.status === "ready" && <WhatsAppButton order={order} />}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid grid-cols-3 gap-3 mt-5">
        <Link href="/orders" className="rounded-2xl p-3 bg-tape-soft">
          <p className="text-[22px] font-extrabold tabular-nums">{toSewCount}</p>
          <p className="text-[13px] font-medium text-muted">to sew</p>
        </Link>
        <Link href="/calendar" className="rounded-2xl p-3 bg-card border border-line">
          <p className="text-[22px] font-extrabold tabular-nums">{fittingsCount}</p>
          <p className="text-[13px] font-medium text-muted">fittings</p>
        </Link>
        <Link href="/orders" className="rounded-2xl p-3 bg-card border border-line">
          <p className="text-[22px] font-extrabold tabular-nums">{readyCount}</p>
          <p className="text-[13px] font-medium text-muted">ready to collect</p>
        </Link>
      </div>

      <div className="flex flex-wrap gap-2 mt-5">
        <Link
          href="/orders"
          className="h-11 px-4 rounded-full border border-line-strong bg-card text-ink text-sm font-semibold inline-flex items-center"
        >
          New order
        </Link>
        <Link
          href="/customers"
          className="h-11 px-4 rounded-full border border-line-strong bg-card text-ink text-sm font-semibold inline-flex items-center"
        >
          New customer
        </Link>
        <Link
          href="/calendar"
          className="h-11 px-4 rounded-full border border-line-strong bg-card text-ink text-sm font-semibold inline-flex items-center"
        >
          Calendar
        </Link>
        <Link
          href="/invoices"
          className="h-11 px-4 rounded-full border border-line-strong bg-card text-ink text-sm font-semibold inline-flex items-center"
        >
          Invoices
        </Link>
      </div>

      {upcoming.length > 0 && (
        <section className="mt-6">
          <h2 className="text-lg font-bold">Next 7 days</h2>
          <ul className="divide-y divide-line bg-card border border-line rounded-2xl mt-3">
            {upcoming.map(({ order, date, kind }) => (
              <li key={`${order.id}-${kind}-${date}`}>
                <Link
                  href={`/orders/${order.id}`}
                  className="px-4 py-3.5 flex items-center justify-between gap-3"
                >
                  <span className="min-w-0">
                    <span className="font-medium truncate block">{customerName(order)}</span>
                    <span className="text-sm text-muted truncate block">
                      {GARMENT_LABELS[order.garment_type]}
                    </span>
                  </span>
                  <span className="text-sm text-right shrink-0">
                    <span className="block text-ink font-medium">
                      {kind} {fmtDate(date)}
                    </span>
                    {today && (
                      <span className="block text-muted">
                        {daysLeftLabel(date, today).text}
                      </span>
                    )}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function WhatsAppButton({ order }: { order: TodayRow }) {
  const [sent, setSent] = useState(false);
  const message = `Salam ${customerName(order)}, baju anda sudah siap dan boleh diambil. Terima kasih! — Ukur, FADS Studio`;
  return (
    <a
      href={waHref(rowPhone(order), message)}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => setSent(true)}
      className={`h-11 px-4 rounded-full text-sm font-semibold flex items-center justify-center ${
        sent ? "bg-ok-soft text-ok" : "bg-whatsapp text-white"
      }`}
    >
      {sent ? "Sent" : "WhatsApp"}
    </a>
  );
}
