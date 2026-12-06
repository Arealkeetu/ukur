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
  RUSH_FEE,
  priceOf,
  rm,
  type AddOnKind,
  type GarmentType,
  type PriceBreakdown,
} from "@/lib/pricing";

type NewAddOn = { kind: AddOnKind; details: string; price: string };

const chip = "h-11 px-4 rounded-full text-sm font-semibold";
const chipOn = `${chip} bg-plum-soft text-plum`;
const chipOff = `${chip} border border-line-strong bg-card text-ink`;

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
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
        <h1 className="text-[28px] leading-tight font-extrabold tracking-tight">Orders</h1>
        <div className="tape w-40 mt-2" aria-hidden="true" />
        <p className="text-sm text-late bg-late-soft border border-line rounded-2xl p-4 mt-4">
          Supabase is not configured. Add keys to <code>.env.local</code>.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-5">
      <h1 className="text-[28px] leading-tight font-extrabold tracking-tight">Orders</h1>
      <div className="tape w-40 mt-2" aria-hidden="true" />

      {error && <p className="text-sm text-rush mt-4">{error}</p>}

      {showForm && (
        <form onSubmit={addOrder} className="mt-5 bg-card border border-line rounded-2xl p-4 space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="o-customer" className="block text-[13px] font-medium text-muted">Customer</label>
            <select
              id="o-customer"
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              required
              className="h-[52px] w-full rounded-xl border-[1.5px] border-line px-4 text-lg font-medium bg-card focus:border-plum outline-none focus-visible:ring-2 focus-visible:ring-plum/30"
            >
              <option value="">Choose customer…</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <p className="text-[13px] font-medium text-muted">Garment</p>
            <div className="flex flex-wrap gap-2">
              {GARMENT_TYPE_OPTIONS.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGarmentType(g)}
                  className={garmentType === g ? chipOn : chipOff}
                >
                  {GARMENT_LABELS[g]}
                </button>
              ))}
            </div>
          </div>

          {garmentType === "other" && (
            <div className="space-y-1.5">
              <label htmlFor="o-price" className="block text-[13px] font-medium text-muted">Price (RM)</label>
              <input
                id="o-price"
                type="text"
                inputMode="decimal"
                value={typedPrice}
                onChange={(e) => setTypedPrice(e.target.value)}
                placeholder="e.g. 90"
                required
                className="h-[52px] w-full rounded-xl border-[1.5px] border-line px-4 text-lg font-medium focus:border-plum outline-none focus-visible:ring-2 focus-visible:ring-plum/30"
              />
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setLining((v) => !v)}
              aria-pressed={lining}
              className={lining ? chipOn : chipOff}
            >
              Lining ×2
            </button>
            <button
              type="button"
              onClick={() => setRush((v) => !v)}
              aria-pressed={rush}
              className={rush ? chipOn : chipOff}
            >
              Rush +{rm(RUSH_FEE)}
            </button>
          </div>

          <div className="space-y-1.5">
            <p className="text-[13px] font-medium text-muted">Add-ons (price typed per order)</p>
            <div className="flex flex-wrap gap-2">
              {ADD_ONS.map((a) => (
                <button
                  key={a.kind}
                  type="button"
                  onClick={() => toggleAddOn(a.kind)}
                  aria-pressed={addOns.some((x) => x.kind === a.kind)}
                  className={addOns.some((x) => x.kind === a.kind) ? chipOn : chipOff}
                >
                  {a.label}
                </button>
              ))}
            </div>
            {addOns.map((a) => (
              <div key={a.kind} className="flex gap-2 mt-2">
                <input
                  type="text"
                  inputMode="decimal"
                  value={a.price}
                  onChange={(e) => updateAddOn(a.kind, { price: e.target.value })}
                  placeholder={`${ADD_ONS.find((x) => x.kind === a.kind)?.label} price (RM)`}
                  className="w-36 h-[52px] rounded-xl border-[1.5px] border-line px-4 text-lg font-medium focus:border-plum outline-none focus-visible:ring-2 focus-visible:ring-plum/30"
                />
                <input
                  type="text"
                  value={a.details}
                  onChange={(e) => updateAddOn(a.kind, { details: e.target.value })}
                  placeholder="Details (optional)"
                  className="flex-1 h-[52px] rounded-xl border-[1.5px] border-line px-4 text-lg font-medium focus:border-plum outline-none focus-visible:ring-2 focus-visible:ring-plum/30"
                />
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="block text-[13px] font-medium text-muted mb-1">Due date</span>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="h-[52px] w-full rounded-xl border-[1.5px] border-line px-4 text-base font-medium bg-card focus:border-plum outline-none focus-visible:ring-2 focus-visible:ring-plum/30"
              />
            </label>
            <label className="block">
              <span className="block text-[13px] font-medium text-muted mb-1">Fitting date</span>
              <input
                type="date"
                value={fittingDate}
                onChange={(e) => setFittingDate(e.target.value)}
                className="h-[52px] w-full rounded-xl border-[1.5px] border-line px-4 text-base font-medium bg-card focus:border-plum outline-none focus-visible:ring-2 focus-visible:ring-plum/30"
              />
            </label>
          </div>

          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Notes (optional)"
            rows={2}
            className="w-full rounded-xl border-[1.5px] border-line px-4 py-3 text-base font-medium focus:border-plum outline-none focus-visible:ring-2 focus-visible:ring-plum/30"
          />

          <div className="rounded-2xl bg-tape-soft p-4">
            {lining && (
              <p className="flex justify-between text-sm">
                <span>Lining ×2</span>
                <span className="tabular-nums">{rm(price.base)}</span>
              </p>
            )}
            {rush && (
              <p className="flex justify-between text-sm">
                <span>Rush</span>
                <span className="tabular-nums">{rm(RUSH_FEE)}</span>
              </p>
            )}
            {addOns.length > 0 && (
              <p className="flex justify-between text-sm">
                <span>Add-ons</span>
                <span className="tabular-nums">{rm(price.addOnsTotal)}</span>
              </p>
            )}
            <p className="flex justify-between items-baseline mt-1">
              <span className="text-sm font-semibold">Total</span>
              <span className="text-[22px] font-extrabold tabular-nums">{rm(price.total)}</span>
            </p>
            <p className="flex justify-between text-[13px] font-medium text-muted mt-0.5">
              <span>Deposit 50%</span>
              <span className="tabular-nums">{rm(price.deposit)}</span>
            </p>
          </div>

          <button
            type="submit"
            disabled={saving || !customerId}
            className="h-[52px] w-full rounded-[14px] bg-plum text-white text-base font-semibold hover:bg-plum-dark disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save order"}
          </button>
        </form>
      )}

      {loading ? (
        <p className="text-muted mt-5">Loading…</p>
      ) : (
        <div className="space-y-6 mt-5">
          {ORDER_STATUSES.map((s) => {
            const col = orders.filter((o) => o.status === s);
            if (col.length === 0) return null;
            return (
              <section key={s}>
                <h2 className="text-[13px] font-medium text-muted mb-2">
                  {STATUS_LABELS[s]} ({col.length})
                </h2>
                <ul className="divide-y divide-line bg-card border border-line rounded-2xl">
                  {col.sort(prioritySort).map((order) => {
                    const last = order.status === "collected";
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
                          </p>
                          <p className="text-sm text-muted truncate">
                            {GARMENT_LABELS[order.garment_type] ?? "Garment"}
                            {order.lining && " · lining"}
                            {order.price != null && ` · ${rm(order.price)}`}
                            {order.due_date && ` · ${dueLabel(order.due_date)}`}
                          </p>
                        </div>
                        {!last && (
                          <button
                            onClick={() => void advance(order)}
                            disabled={busyId === order.id}
                            className="shrink-0 h-11 px-4 rounded-full border border-line-strong bg-card text-ink text-sm font-semibold disabled:opacity-50"
                          >
                            {busyId === order.id ? "Saving…" : "Next"}
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
          {orders.length === 0 && !showForm && (
            <div className="bg-card border border-line rounded-2xl p-4">
              <p className="text-sm font-semibold">No orders yet.</p>
              <p className="text-[13px] font-medium text-muted mt-1">Tap New order to start the first one.</p>
            </div>
          )}
        </div>
      )}

      <p className="mt-6 text-sm text-muted">
        Today&rsquo;s priority list lives on <Link href="/today" className="font-semibold text-plum">Today</Link>.
        Invoices open from <Link href="/invoices" className="font-semibold text-plum">Invoices</Link>.
      </p>

      {!showForm && (
        <button
          onClick={() => setShowForm(true)}
          className="h-[52px] w-full rounded-[14px] bg-plum text-white text-base font-semibold hover:bg-plum-dark mt-6"
        >
          New order
        </button>
      )}
    </div>
  );
}
