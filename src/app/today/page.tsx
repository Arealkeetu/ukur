"use client";

import { useEffect, useState } from "react";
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

export default function TodayPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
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
      .select("*, customers(name)");
    if (error) setError(error.message);
    else setOrders((data as Order[]) ?? []);
    setLoading(false);
  }

  useEffect(() => {
    void (async () => {
      await fetchAll();
    })();
  }, []);

  async function advance(order: Order) {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    const idx = ORDER_STATUSES.indexOf(order.status);
    const next = ORDER_STATUSES[Math.min(idx + 1, ORDER_STATUSES.length - 1)];
    const { error } = await supabase
      .from("orders")
      .update({ status: next })
      .eq("id", order.id);
    if (error) {
      setError(error.message);
      return;
    }
    void fetchAll();
  }

  if (!isSupabaseConfigured) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <h1 className="text-2xl font-semibold mb-3">Today</h1>
        <p className="text-sm text-amber-900 bg-amber-50 border border-amber-300 rounded-lg p-4">
          Supabase is not configured. Add keys to <code>.env.local</code>.
        </p>
      </div>
    );
  }

  const active = orders.filter((o) => o.status !== "collected").sort(prioritySort);
  const todayOrders = today
    ? active.filter((o) => o.rush || (o.due_date !== null && o.due_date <= today))
    : [];

  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <h1 className="text-2xl font-semibold mb-4">Today</h1>
      {error && <p className="text-sm text-red-600 mb-3">{error}</p>}
      {loading ? (
        <p className="text-neutral-500">Loading…</p>
      ) : todayOrders.length === 0 ? (
        <p className="text-neutral-500">Nothing urgent. All orders on track.</p>
      ) : (
        <ul className="divide-y divide-neutral-200 rounded-lg border border-neutral-200 bg-white">
          {todayOrders.map((order) => {
            const last = order.status === "collected";
            return (
              <li key={order.id} className="px-4 py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium truncate">
                    {customerName(order)}
                    {order.rush && (
                      <span className="ml-2 rounded-full bg-red-100 text-red-700 text-xs px-2 py-0.5">
                        RUSH
                      </span>
                    )}
                  </p>
                  <p className="text-sm text-neutral-500">
                    {STATUS_LABELS[order.status]}
                    {order.due_date && ` · ${dueLabel(order.due_date)}`}
                  </p>
                </div>
                {!last && (
                  <button
                    onClick={() => void advance(order)}
                    className="shrink-0 rounded-full border border-neutral-300 px-3 py-1.5 text-sm font-medium hover:bg-neutral-100"
                  >
                    → Next
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
