"use client";

import { useEffect, useState } from "react";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase";
import {
  ORDER_STATUSES,
  STATUS_LABELS,
  prioritySort,
  customerName,
  dueLabel,
  todayISO,
  type Order,
  type OrderStatus,
} from "@/lib/orders";

type Tab = "today" | "board";

export default function OrdersPage() {
  const [tab, setTab] = useState<Tab>("today");
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [customers, setCustomers] = useState<{ id: string; name: string }[]>([]);
  const [customerId, setCustomerId] = useState("");
  const [status, setStatus] = useState<OrderStatus>("consult");
  const [dueDate, setDueDate] = useState("");
  const [rush, setRush] = useState(false);
  const [saving, setSaving] = useState(false);
  // "Today" is only known in the browser (new Date() during prerender would freeze build time).
  const [today, setToday] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setToday(todayISO()), 0);
    return () => clearTimeout(t);
  }, []);

  async function fetchAll() {
    const supabase = getSupabase();
    if (!supabase) {
      setLoading(false);
      return;
    }
    const { data, error } = await supabase
      .from("orders")
      .select("*, customers(name)");
    if (error) setError(error.message);
    else setOrders((data as Order[]) ?? []);

    const { data: custs } = await supabase.from("customers").select("id, name").order("name");
    setCustomers((custs as { id: string; name: string }[]) ?? []);
    setLoading(false);
  }

  useEffect(() => {
    void (async () => {
      await fetchAll();
    })();
  }, []);

  async function addOrder(e: React.FormEvent) {
    e.preventDefault();
    if (!customerId) return;
    setSaving(true);
    setError(null);
    const supabase = getSupabase();
    if (!supabase) return;
    const { error } = await supabase.from("orders").insert({
      customer_id: customerId,
      status,
      due_date: dueDate || null,
      rush,
    } as never);
    setSaving(false);
    if (error) {
      setError(error.message);
      return;
    }
    setShowForm(false);
    setCustomerId("");
    setDueDate("");
    setRush(false);
    void fetchAll();
  }

  async function advance(order: Order) {
    const supabase = getSupabase();
    if (!supabase) return;
    const idx = ORDER_STATUSES.indexOf(order.status);
    const next = ORDER_STATUSES[Math.min(idx + 1, ORDER_STATUSES.length - 1)];
    const { error } = await supabase
      .from("orders")
      .update({ status: next } as never)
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
        <h1 className="text-2xl font-semibold mb-3">Orders</h1>
        <p className="text-sm text-amber-900 bg-amber-50 border border-amber-300 rounded-lg p-4">
          Supabase is not configured. Add keys to <code>.env.local</code>.
        </p>
      </div>
    );
  }

  const active = orders
    .filter((o) => o.status !== "collected")
    .sort(prioritySort);
  const todayOrders = today
    ? active.filter((o) => o.rush || (o.due_date !== null && o.due_date <= today))
    : [];

  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <div className="flex items-center justify-between mb-3">
        <h1 className="text-2xl font-semibold">Orders</h1>
        <button
          onClick={() => setShowForm((v) => !v)}
          className="rounded-full bg-neutral-900 text-white px-4 py-2 text-sm font-medium hover:bg-neutral-700"
        >
          {showForm ? "Close" : "+ New order"}
        </button>
      </div>

      <div className="flex gap-2 mb-4">
        {(["today", "board"] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-1.5 rounded-full text-sm font-medium ${
              tab === t ? "bg-neutral-900 text-white" : "bg-white border border-neutral-200 text-neutral-700"
            }`}
          >
            {t === "today" ? "Today" : "Board"}
          </button>
        ))}
      </div>

      {showForm && (
        <form onSubmit={addOrder} className="mb-6 rounded-lg border border-neutral-200 bg-white p-4 space-y-3">
          <select
            value={customerId}
            onChange={(e) => setCustomerId(e.target.value)}
            required
            className="w-full rounded-md border border-neutral-300 px-3 py-2 text-base bg-white"
          >
            <option value="">Choose customer…</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as OrderStatus)}
            className="w-full rounded-md border border-neutral-300 px-3 py-2 text-base bg-white"
          >
            {ORDER_STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s]}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="w-full rounded-md border border-neutral-300 px-3 py-2 text-base"
          />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={rush} onChange={(e) => setRush(e.target.checked)} />
            Rush order
          </label>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button
            type="submit"
            disabled={saving || !customerId}
            className="w-full rounded-md bg-neutral-900 text-white py-2.5 text-base font-medium disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save order"}
          </button>
        </form>
      )}

      {loading ? (
        <p className="text-neutral-500">Loading…</p>
      ) : tab === "today" ? (
        <TodayList orders={todayOrders} onAdvance={advance} />
      ) : (
        <Board orders={orders} onAdvance={advance} />
      )}
    </div>
  );
}

type OrderRowProps = {
  order: Order;
  onAdvance: (o: Order) => void;
};

function OrderRow({ order, onAdvance }: OrderRowProps) {
  const last = order.status === "collected";
  return (
    <li className="px-4 py-3 flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="font-medium truncate">
          {customerName(order)}
          {order.rush && (
            <span className="ml-2 rounded-full bg-red-100 text-red-700 text-xs px-2 py-0.5">RUSH</span>
          )}
        </p>
        <p className="text-sm text-neutral-500">
          {STATUS_LABELS[order.status]}
          {order.due_date && ` · ${dueLabel(order.due_date)}`}
        </p>
      </div>
      {!last && (
        <button
          onClick={() => onAdvance(order)}
          className="shrink-0 rounded-full border border-neutral-300 px-3 py-1.5 text-sm font-medium hover:bg-neutral-100"
        >
          → Next
        </button>
      )}
    </li>
  );
}

function TodayList({ orders, onAdvance }: { orders: Order[]; onAdvance: (o: Order) => void }) {
  if (orders.length === 0)
    return <p className="text-neutral-500">Nothing urgent. All orders on track.</p>;
  return (
    <ul className="divide-y divide-neutral-200 rounded-lg border border-neutral-200 bg-white">
      {orders.map((o) => (
        <OrderRow key={o.id} order={o} onAdvance={onAdvance} />
      ))}
    </ul>
  );
}

function Board({ orders, onAdvance }: { orders: Order[]; onAdvance: (o: Order) => void }) {
  return (
    <div className="space-y-6">
      {ORDER_STATUSES.map((s) => {
        const col = orders.filter((o) => o.status === s);
        if (col.length === 0) return null;
        return (
          <section key={s}>
            <h2 className="text-sm font-semibold text-neutral-500 uppercase tracking-wide mb-2">
              {STATUS_LABELS[s]} ({col.length})
            </h2>
            <ul className="divide-y divide-neutral-200 rounded-lg border border-neutral-200 bg-white">
              {col.map((o) => (
                <OrderRow key={o.id} order={o} onAdvance={onAdvance} />
              ))}
            </ul>
          </section>
        );
      })}
      {orders.length === 0 && (
        <p className="text-neutral-500">No orders yet. Tap + New order to create one.</p>
      )}
      {orders.some((o) => o.status === "collected") && (
        <p className="text-sm text-neutral-400">
          {orders.filter((o) => o.status === "collected").length} collected.
        </p>
      )}
    </div>
  );
}
