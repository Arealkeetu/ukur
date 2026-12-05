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
  GARMENT_TYPE_OPTIONS,
  type Order,
  type OrderAddOn,
} from "@/lib/orders";
import {
  ADD_ONS,
  GARMENT_LABELS,
  priceOf,
  rm,
  type AddOnKind,
  type GarmentType,
  type PriceBreakdown,
} from "@/lib/pricing";

type NewAddOn = { kind: AddOnKind; details: string; price: string };

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [customers, setCustomers] = useState<{ id: string; name: string }[]>([]);

  // New-order form.
  const [customerId, setCustomerId] = useState("");
  const [garmentType, setGarmentType] = useState<GarmentType>("kurung_moden");
  const [typedPrice, setTypedPrice] = useState("");
  const [lining, setLining] = useState(false);
  const [rush, setRush] = useState(false);
  const [dueDate, setDueDate] = useState("");
  const [fittingDate, setFittingDate] = useState("");
  const [notes, setNotes] = useState("");
  const [addOns, setAddOns] = useState<NewAddOn[]>([]);
  const [saving, setSaving] = useState(false);

  const price: PriceBreakdown = priceOf({
    garmentType,
    lining,
    rush,
    basePrice: typedPrice === "" ? null : Number(typedPrice),
    addOns: addOns.map((a) => ({ price: a.price === "" ? 0 : Number(a.price) })),
  });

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

    const { data: custs } = await supabase.from("customers").select("id, name").order("name");
    setCustomers((custs as { id: string; name: string }[]) ?? []);
    setLoading(false);
  }

  useEffect(() => {
    void (async () => {
      await fetchAll();
    })();
  }, []);

  function toggleAddOn(kind: AddOnKind) {
    setAddOns((list) =>
      list.some((a) => a.kind === kind)
        ? list.filter((a) => a.kind !== kind)
        : [...list, { kind, details: "", price: "" }]
    );
  }

  function updateAddOn(kind: AddOnKind, patch: Partial<NewAddOn>) {
    setAddOns((list) => list.map((a) => (a.kind === kind ? { ...a, ...patch } : a)));
  }

  async function addOrder(e: React.FormEvent) {
    e.preventDefault();
    if (!customerId) return;
    setSaving(true);
    setError(null);
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    const { error } = await supabase.from("orders").insert({
      customer_id: customerId,
      garment_type: garmentType,
      lining,
      rush,
      due_date: dueDate || null,
      fitting_date: fittingDate || null,
      notes: notes.trim() || null,
      price: price.total,
      add_ons: addOns.map<Partial<OrderAddOn>>((a) => ({
        kind: a.kind,
        details: a.details.trim() || null,
        price: a.price === "" ? 0 : Number(a.price),
      })),
    });
    setSaving(false);
    if (error) {
      setError(error.message);
      return;
    }
    setShowForm(false);
    setCustomerId("");
    setGarmentType("kurung_moden");
    setTypedPrice("");
    setLining(false);
    setRush(false);
    setDueDate("");
    setFittingDate("");
    setNotes("");
    setAddOns([]);
    void fetchAll();
  }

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
        <h1 className="text-2xl font-semibold mb-3">Orders</h1>
        <p className="text-sm text-amber-900 bg-amber-50 border border-amber-300 rounded-lg p-4">
          Supabase is not configured. Add keys to <code>.env.local</code>.
        </p>
      </div>
    );
  }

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

      {error && <p className="text-sm text-red-600 mb-3">{error}</p>}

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

          <div className="grid grid-cols-2 gap-2">
            {GARMENT_TYPE_OPTIONS.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGarmentType(g)}
                className={`rounded-md border px-3 py-2 text-sm font-medium ${
                  garmentType === g
                    ? "border-neutral-900 bg-neutral-900 text-white"
                    : "border-neutral-300 bg-white text-neutral-700"
                }`}
              >
                {GARMENT_LABELS[g]}
              </button>
            ))}
          </div>

          {garmentType === "other" && (
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              value={typedPrice}
              onChange={(e) => setTypedPrice(e.target.value)}
              placeholder="Price (RM)"
              required
              className="w-full rounded-md border border-neutral-300 px-3 py-2 text-base"
            />
          )}

          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={lining} onChange={(e) => setLining(e.target.checked)} />
            Lining (base price ×2)
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={rush} onChange={(e) => setRush(e.target.checked)} />
            Rush (+RM 50)
          </label>

          <fieldset className="rounded-md border border-neutral-200 p-3">
            <legend className="text-sm text-neutral-500 px-1">Add-ons (price typed per order)</legend>
            <div className="flex flex-wrap gap-2 mb-2">
              {ADD_ONS.map((a) => (
                <button
                  key={a.kind}
                  type="button"
                  onClick={() => toggleAddOn(a.kind)}
                  className={`rounded-full border px-3 py-1.5 text-sm ${
                    addOns.some((x) => x.kind === a.kind)
                      ? "border-neutral-900 bg-neutral-900 text-white"
                      : "border-neutral-300 bg-white text-neutral-700"
                  }`}
                >
                  {a.label}
                </button>
              ))}
            </div>
            {addOns.map((a) => (
              <div key={a.kind} className="flex gap-2 mb-2">
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  value={a.price}
                  onChange={(e) => updateAddOn(a.kind, { price: e.target.value })}
                  placeholder={`${ADD_ONS.find((x) => x.kind === a.kind)?.label} price (RM)`}
                  className="w-36 rounded-md border border-neutral-300 px-3 py-2 text-base"
                />
                <input
                  type="text"
                  value={a.details}
                  onChange={(e) => updateAddOn(a.kind, { details: e.target.value })}
                  placeholder="Details (optional)"
                  className="flex-1 rounded-md border border-neutral-300 px-3 py-2 text-base"
                />
              </div>
            ))}
          </fieldset>

          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="block text-xs text-neutral-500 mb-1">Due date</span>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-md border border-neutral-300 px-3 py-2 text-base"
              />
            </label>
            <label className="block">
              <span className="block text-xs text-neutral-500 mb-1">Fitting date</span>
              <input
                type="date"
                value={fittingDate}
                onChange={(e) => setFittingDate(e.target.value)}
                className="w-full rounded-md border border-neutral-300 px-3 py-2 text-base"
              />
            </label>
          </div>

          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Notes (optional)"
            rows={2}
            className="w-full rounded-md border border-neutral-300 px-3 py-2 text-base"
          />

          <div className="rounded-md bg-neutral-100 p-3 text-sm space-y-0.5">
            <p className="flex justify-between">
              <span>Base</span>
              <span className="tabular-nums">{rm(price.base)}</span>
            </p>
            {lining && (
              <p className="flex justify-between">
                <span>Lining ×2</span>
                <span className="tabular-nums">{rm(price.base)}</span>
              </p>
            )}
            {rush && (
              <p className="flex justify-between">
                <span>Rush</span>
                <span className="tabular-nums">RM 50.00</span>
              </p>
            )}
            {addOns.length > 0 && (
              <p className="flex justify-between">
                <span>Add-ons</span>
                <span className="tabular-nums">{rm(price.addOnsTotal)}</span>
              </p>
            )}
            <p className="flex justify-between font-semibold border-t border-neutral-200 pt-1 mt-1">
              <span>Total</span>
              <span className="tabular-nums">{rm(price.total)}</span>
            </p>
            <p className="flex justify-between text-neutral-500">
              <span>Deposit 50%</span>
              <span className="tabular-nums">{rm(price.deposit)}</span>
            </p>
          </div>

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
      ) : (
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
                  {col.sort(prioritySort).map((order) => {
                    const last = order.status === "collected";
                    return (
                      <li key={order.id} className="px-4 py-3 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-medium truncate">
                            {customerName(order)}
                            {order.rush && (
                              <span className="ml-2 rounded-full bg-red-100 text-red-700 text-xs px-2 py-0.5">RUSH</span>
                            )}
                          </p>
                          <p className="text-sm text-neutral-500 truncate">
                            {GARMENT_LABELS[order.garment_type] ?? "Garment"}
                            {order.lining && " · lining"}
                            {order.price != null && ` · ${rm(order.price)}`}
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
              </section>
            );
          })}
          {orders.length === 0 && (
            <p className="text-neutral-500">No orders yet. Tap + New order to create one.</p>
          )}
        </div>
      )}

      <p className="mt-6 text-sm text-neutral-400">
        Today&rsquo;s priority list lives on{" "}
        <Link href="/today" className="underline">Today</Link>. Invoices open from{" "}
        <Link href="/invoices" className="underline">Invoices</Link>.
      </p>
    </div>
  );
}
