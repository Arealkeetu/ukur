"use client";

import { useEffect, useRef, useState } from "react";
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
  GARMENT_TYPE_OPTIONS,
  type Order,
  type OrderAddOn,
  type OrderStatus,
} from "@/lib/orders";
import { fmtDate, daysLeftLabel, type DaysLeftTone } from "@/lib/dates";
import {
  ADD_ONS,
  GARMENT_LABELS,
  RUSH_FEE,
  priceOf,
  rm,
  type AddOnKind,
  type GarmentType,
} from "@/lib/pricing";

type NewAddOn = { kind: AddOnKind; details: string; price: string };

const chip = "h-11 px-4 rounded-full text-sm font-semibold";
const chipOn = `${chip} bg-plum-soft text-plum`;
const chipOff = `${chip} border border-line-strong bg-card text-ink`;

function daysBadgeClass(tone: DaysLeftTone): string {
  if (tone === "late") return "bg-late-soft text-late";
  if (tone === "soon") return "bg-tape-soft text-late";
  return "bg-plum-soft text-muted";
}

const UNDO_MS = 6000;

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [customers, setCustomers] = useState<{ id: string; name: string }[]>([]);
  const [showCollected, setShowCollected] = useState(false);
  // Undo strip: which order just moved, and when it should fade.
  const [movedId, setMovedId] = useState<string | null>(null);
  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // New-order form.
  const [customerId, setCustomerId] = useState("");
  const [garmentType, setGarmentType] = useState<GarmentType>("kurung_moden");
  const [typedTotal, setTypedTotal] = useState("");
  const [lining, setLining] = useState(false);
  const [rush, setRush] = useState(false);
  const [dueDate, setDueDate] = useState("");
  const [fittingDate, setFittingDate] = useState("");
  const [notes, setNotes] = useState("");
  const [addOns, setAddOns] = useState<NewAddOn[]>([]);
  const [saving, setSaving] = useState(false);

  // Blank input = follow the usual price until she types.
  const usualTotal = priceOf({
    garmentType,
    lining,
    rush,
    basePrice: null,
    addOns: addOns.map((a) => ({ price: a.price === "" ? 0 : Number(a.price) })),
  }).total;
  const totalError =
    typedTotal !== "" && (Number.isNaN(Number(typedTotal)) || Number(typedTotal) < 0);
  const finalTotal = typedTotal === "" ? usualTotal : Number(typedTotal);
  const deposit = finalTotal / 2;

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

  useEffect(() => () => {
    if (undoTimer.current) clearTimeout(undoTimer.current);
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
    if (!customerId || totalError) return;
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
      price: finalTotal,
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
    setTypedTotal("");
    setLining(false);
    setRush(false);
    setDueDate("");
    setFittingDate("");
    setNotes("");
    setAddOns([]);
    void fetchAll();
  }

  function clearUndo() {
    if (undoTimer.current) clearTimeout(undoTimer.current);
    setMovedId(null);
  }

  async function setStatus(order: Order, next: OrderStatus, opts?: { undo?: boolean }) {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    setBusyId(order.id);
    const { error: uErr } = await supabase
      .from("orders")
      .update({ status: next })
      .eq("id", order.id);
    setBusyId(null);
    if (uErr) {
      setError(uErr.message);
      return;
    }
    setOrders((list) => list.map((o) => (o.id === order.id ? { ...o, status: next } : o)));
    if (opts?.undo) {
      setMovedId(order.id);
      if (undoTimer.current) clearTimeout(undoTimer.current);
      undoTimer.current = setTimeout(() => setMovedId(null), UNDO_MS);
    } else {
      clearUndo();
    }
  }

  async function advance(order: Order) {
    const idx = ORDER_STATUSES.indexOf(order.status);
    const next = ORDER_STATUSES[Math.min(idx + 1, ORDER_STATUSES.length - 1)];
    // Keep the Undo strip visible when the order tucks away into history.
    if (next === "collected") setShowCollected(true);
    await setStatus(order, next, { undo: true });
  }

  async function undo(order: Order) {
    const back = prevStatus(order.status);
    if (!back) return;
    await setStatus(order, back);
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

  const boardOrders = orders.filter(isActive);
  const collectedOrders = orders.filter((o) => !isActive(o));

  const statusSections: OrderStatus[] = ORDER_STATUSES.filter((s) => s !== "collected");

  function renderRow(order: Order) {
    const days = order.due_date ? daysLeftLabel(order.due_date, todayISO()) : null;
    const justMoved = movedId === order.id;
    const back = prevStatus(order.status);
    return (
      <li key={order.id} className="px-4 py-3.5 flex items-center justify-between gap-3">
        <Link href={`/orders/${order.id}`} className="min-w-0 flex-1 text-left">
          <p className="font-medium truncate flex items-center gap-2">
            <span className="truncate min-w-0">{customerName(order)}</span>
            {order.rush && (
              <span className="shrink-0 px-2 py-0.5 rounded-full text-xs font-semibold bg-rush-soft text-rush">
                Rush
              </span>
            )}
            {days && (
              <span
                className={`shrink-0 px-2 py-0.5 rounded-full text-xs font-semibold ${daysBadgeClass(days.tone)}`}
              >
                {days.text}
              </span>
            )}
            <span className="shrink-0 text-muted" aria-hidden="true">›</span>
          </p>
          <p className="text-sm text-muted truncate">
            {GARMENT_LABELS[order.garment_type] ?? "Garment"}
            {order.lining && " · lining"}
            {order.price != null && ` · ${rm(order.price)}`}
            {order.due_date && ` · due ${fmtDate(order.due_date)}`}
          </p>
        </Link>
        {justMoved && back ? (
          <button
            onClick={() => void undo(order)}
            className="shrink-0 max-w-[45%] h-11 px-4 rounded-full bg-plum-soft text-plum text-sm font-semibold truncate"
          >
            Moved to {STATUS_LABELS[order.status]} · Undo
          </button>
        ) : (
          order.status !== "collected" && (
            <button
              onClick={() => void advance(order)}
              disabled={busyId === order.id}
              className="shrink-0 h-11 px-4 rounded-full border border-line-strong bg-card text-ink text-sm font-semibold disabled:opacity-50"
            >
              {busyId === order.id ? "Saving…" : "Next"}
            </button>
          )
        )}
      </li>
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

          <div className="rounded-2xl bg-tape-soft p-4 space-y-1">
            {lining && (
              <p className="flex justify-between text-sm">
                <span>Lining ×2</span>
                <span className="tabular-nums">{rm(usualTotal - (rush ? RUSH_FEE : 0) - addOns.reduce((s, a) => s + (a.price === "" ? 0 : Number(a.price)), 0))}</span>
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
                <span className="tabular-nums">
                  {rm(addOns.reduce((s, a) => s + (a.price === "" ? 0 : Number(a.price)), 0))}
                </span>
              </p>
            )}
            <div className="pt-1">
              <label htmlFor="o-total" className="block text-[13px] font-medium text-muted">
                Total (RM) — usual price shown until you type
              </label>
              <input
                id="o-total"
                type="text"
                inputMode="decimal"
                value={typedTotal}
                onChange={(e) => setTypedTotal(e.target.value)}
                placeholder={rm(usualTotal)}
                className={`mt-1 h-[52px] w-full rounded-xl border-[1.5px] bg-card px-4 text-lg font-medium outline-none focus-visible:ring-2 focus-visible:ring-plum/30 ${
                  totalError ? "border-rush" : "border-line focus:border-plum"
                }`}
              />
              {totalError && <p className="text-[13px] text-rush mt-1">Enter a number, e.g. 120</p>}
              {typedTotal !== "" && !totalError && Number(typedTotal) !== usualTotal && (
                <button
                  type="button"
                  onClick={() => setTypedTotal("")}
                  className="mt-2 h-11 px-4 rounded-full bg-plum-soft text-plum text-sm font-semibold"
                >
                  Use usual price ({rm(usualTotal)})
                </button>
              )}
            </div>
            <p className="flex justify-between items-baseline mt-1">
              <span className="text-sm font-semibold">Total</span>
              <span className="text-[22px] font-extrabold tabular-nums">{rm(finalTotal)}</span>
            </p>
            <p className="flex justify-between text-[13px] font-medium text-muted">
              <span>Deposit 50%</span>
              <span className="tabular-nums">{rm(deposit)}</span>
            </p>
          </div>

          <button
            type="submit"
            disabled={saving || !customerId || totalError}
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
          {statusSections.map((s) => {
            const col = boardOrders.filter((o) => o.status === s);
            if (col.length === 0) return null;
            return (
              <section key={s}>
                <h2 className="text-[13px] font-medium text-muted mb-2">
                  {STATUS_LABELS[s]} ({col.length})
                </h2>
                <ul className="divide-y divide-line bg-card border border-line rounded-2xl">
                  {col.sort(prioritySort).map(renderRow)}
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
          {collectedOrders.length > 0 && (
            <section>
              <button
                onClick={() => setShowCollected((v) => !v)}
                aria-expanded={showCollected}
                className="h-11 px-4 rounded-full border border-line-strong bg-card text-ink text-sm font-semibold"
              >
                {showCollected ? "Hide collected" : `Show collected (${collectedOrders.length})`}
              </button>
              {showCollected && (
                <div className="mt-2">
                  <h2 className="text-[13px] font-medium text-muted mb-2">
                    Collected ({collectedOrders.length})
                  </h2>
                  <ul className="divide-y divide-line bg-card border border-line rounded-2xl">
                    {collectedOrders.sort(prioritySort).map(renderRow)}
                  </ul>
                </div>
              )}
            </section>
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
