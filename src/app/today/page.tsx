"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";
import {
  ORDER_STATUSES,
  STATUS_LABELS,
  prioritySort,
  customerName,
  dueLabel,
  todayISO,
  type Order,
} from "@/lib/orders";
import { priceOf, rm, DEPOSIT_RATE } from "@/lib/pricing";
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

export default function TodayPage() {
  const [orders, setOrders] = useState<TodayRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  // "Today" is only known in the browser (new Date() during prerender would freeze build time).
  const [today, setToday] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setToday(todayISO()), 0);
    return () => clearTimeout(t);
  }, []);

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
    void fetchAll();
  }

  if (!isSupabaseConfigured) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-5">
        <h1 className="text-[28px] leading-tight font-extrabold tracking-tight">Today</h1>
        <p className="text-sm text-late bg-late-soft border border-line rounded-2xl p-4 mt-4">
          Supabase is not configured. Add keys to <code>.env.local</code>.
        </p>
      </div>
    );
  }

  const active = orders.filter((o) => o.status !== "collected").sort(prioritySort);
  const todayOrders = today
    ? active.filter((o) => o.rush || (o.due_date !== null && o.due_date <= today))
    : [];

  const toSewCount = todayOrders.filter(
    (o) => o.status === "measured" || o.status === "cutting" || o.status === "sewing"
  ).length;
  const fittingsCount = todayOrders.filter((o) => o.status === "fitting").length;
  const toCollect = active
    .filter((o) => o.status === "ready" || o.status === "fitting")
    .reduce((sum, o) => sum + totalDue(o) * (1 - DEPOSIT_RATE), 0);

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
      <h1 className="text-[28px] leading-tight font-extrabold tracking-tight">Today</h1>
      <div className="tape w-40 mt-2" aria-hidden="true" />

      {error && <p className="text-sm text-rush mt-4">{error}</p>}

      <div className="grid grid-cols-[1fr_1fr_1.25fr] gap-3 mt-5">
        <div className="rounded-2xl p-3 bg-tape-soft">
          <p className="text-[22px] font-extrabold tabular-nums">{toSewCount}</p>
          <p className="text-[13px] font-medium text-muted">to sew</p>
        </div>
        <div className="rounded-2xl p-3 bg-card border border-line">
          <p className="text-[22px] font-extrabold tabular-nums">{fittingsCount}</p>
          <p className="text-[13px] font-medium text-muted">fittings</p>
        </div>
        <div className="rounded-2xl p-3 bg-card border border-line">
          <p className="text-[22px] font-extrabold tabular-nums">{toCollect.toFixed(2)}</p>
          <p className="text-[13px] font-medium text-muted">RM to collect</p>
        </div>
      </div>

      {loading ? (
        <p className="text-muted mt-5">Loading…</p>
      ) : todayOrders.length === 0 ? (
        <div className="bg-card border border-line rounded-2xl p-4 mt-5">
          <p className="text-sm font-semibold">Nothing due today.</p>
          <p className="text-[13px] font-medium text-muted mt-1">
            No rush or overdue orders. Tap New order to start one.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-line bg-card border border-line rounded-2xl mt-5">
          {todayOrders.map((order) => {
            const last = order.status === "collected";
            const overdueDays = order.due_date && today ? overdue(order.due_date, today) : 0;
            return (
              <li key={order.id} className="px-4 py-3.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium truncate flex items-center gap-2">
                    <span className="truncate min-w-0">{customerName(order)}</span>
                    {order.rush && (
                      <span className="shrink-0 px-2 py-0.5 rounded-full text-xs font-semibold bg-rush-soft text-rush">
                        Rush
                      </span>
                    )}
                    {overdueDays > 0 && (
                      <span className="shrink-0 px-2 py-0.5 rounded-full text-xs font-semibold bg-late-soft text-late">
                        Overdue {overdueDays} {overdueDays === 1 ? "day" : "days"}
                      </span>
                    )}
                    {order.status === "ready" && (
                      <span className="shrink-0 px-2 py-0.5 rounded-full text-xs font-semibold bg-ok-soft text-ok">
                        Ready
                      </span>
                    )}
                  </p>
                  <p className="text-sm text-muted truncate">
                    {STATUS_LABELS[order.status]}
                    {order.due_date && ` · ${dueLabel(order.due_date)}`}
                  </p>
                </div>
                <div className="flex flex-col gap-2 items-end shrink-0">
                  {!last && (
                    <button
                      onClick={() => void advance(order)}
                      disabled={busyId === order.id}
                      className="h-11 px-4 rounded-full border border-line-strong bg-card text-ink text-sm font-semibold disabled:opacity-50"
                    >
                      {busyId === order.id ? "Saving…" : "Next"}
                    </button>
                  )}
                  {order.status === "ready" && <WhatsAppButton order={order} />}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Link
        href="/orders"
        className="mt-6 flex h-[52px] w-full rounded-[14px] bg-plum text-white text-base font-semibold hover:bg-plum-dark items-center justify-center"
      >
        New order
      </Link>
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

function totalDue(order: Order): number {
  return priceOf({
    garmentType: order.garment_type,
    lining: order.lining,
    rush: order.rush,
    basePrice: order.price,
    addOns: order.add_ons ?? [],
  }).total;
}

function overdue(dueDate: string, today: string): number {
  const diff = Math.floor(
    (Date.parse(`${today}T00:00:00`) - Date.parse(`${dueDate}T00:00:00`)) / 86400000
  );
  return diff > 0 ? diff : 0;
}
