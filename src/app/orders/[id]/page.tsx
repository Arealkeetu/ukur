"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { getSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";
import {
  GARMENT_TYPE_OPTIONS,
  ORDER_STATUSES,
  STATUS_LABELS,
  customerName,
  prevStatus,
  todayISO,
  type Order,
  type OrderStatus,
} from "@/lib/orders";
import { fmtDate, daysLeftLabel, type DaysLeftTone } from "@/lib/dates";
import {
  ADD_ON_LABELS,
  GARMENT_LABELS,
  priceOf,
  rm,
  type AddOnKind,
  type GarmentType,
} from "@/lib/pricing";
import { balance, paidTotal, type Invoice, type Payment } from "@/lib/invoice";

const chip = "h-11 px-4 rounded-full text-sm font-semibold";
const chipOn = `${chip} bg-plum-soft text-plum`;
const chipOff = `${chip} border border-line-strong bg-card text-ink`;

function daysBadgeClass(tone: DaysLeftTone): string {
  if (tone === "late") return "bg-late-soft text-late";
  if (tone === "soon") return "bg-tape-soft text-late";
  return "bg-plum-soft text-muted";
}

// useParams() is runtime-only, so the page streams in after prerender.
export default function OrderDetailPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-3xl px-4 py-5 text-muted">Loading…</div>}>
      <OrderDetail />
    </Suspense>
  );
}

function OrderDetail() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [order, setOrder] = useState<Order | null>(null);
  const [invoices, setInvoices] = useState<(Invoice & { payments?: Payment[] })[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Edit form state, seeded from the saved order.
  const [garmentType, setGarmentType] = useState<GarmentType>("kurung_moden");
  const [lining, setLining] = useState(false);
  const [rush, setRush] = useState(false);
  const [dueDate, setDueDate] = useState("");
  const [fittingDate, setFittingDate] = useState("");
  const [notes, setNotes] = useState("");
  const [typedTotal, setTypedTotal] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [busyStatus, setBusyStatus] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function fetchAll() {
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !id) {
      setLoading(false);
      return;
    }
    const { data: ord, error: oErr } = await supabase
      .from("orders")
      .select("*, customers(name)")
      .eq("id", id)
      .single();
    if (oErr) setError(oErr.message);
    else {
      const o = ord as Order;
      setOrder(o);
      setGarmentType(o.garment_type);
      setLining(o.lining);
      setRush(o.rush);
      setDueDate(o.due_date ?? "");
      setFittingDate(o.fitting_date ?? "");
      setNotes(o.notes ?? "");
      setTypedTotal(o.price != null ? String(o.price) : "");
    }

    const { data: invs, error: iErr } = await supabase
      .from("invoices")
      .select("*, payments(*)")
      .eq("order_id", id);
    if (iErr) setError(iErr.message);
    else setInvoices((invs as (Invoice & { payments: Payment[] })[]) ?? []);
    setLoading(false);
  }

  useEffect(() => {
    void (async () => {
      await fetchAll();
    })();
  }, [id]);

  // The usual price from garment/lining/rush + saved add-ons.
  const usualTotal = order
    ? priceOf({
        garmentType,
        lining,
        rush,
        basePrice: null,
        addOns: (order.add_ons ?? []).map((a) => ({ price: Number(a.price ?? 0) })),
      }).total
    : 0;
  const totalError =
    typedTotal !== "" && (Number.isNaN(Number(typedTotal)) || Number(typedTotal) < 0);

  async function moveStage(next: OrderStatus) {
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !order) return;
    setBusyStatus(true);
    setError(null);
    const { error: uErr } = await supabase
      .from("orders")
      .update({ status: next })
      .eq("id", order.id);
    setBusyStatus(false);
    if (uErr) {
      setError(uErr.message);
      return;
    }
    setOrder({ ...order, status: next });
  }

  async function saveChanges(e: React.FormEvent) {
    e.preventDefault();
    if (!order || totalError) return;
    setSaving(true);
    setError(null);
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setSaving(false);
      return;
    }
    const { error: uErr } = await supabase
      .from("orders")
      .update({
        garment_type: garmentType,
        lining,
        rush,
        due_date: dueDate || null,
        fitting_date: fittingDate || null,
        notes: notes.trim() || null,
        price: typedTotal === "" ? null : Number(typedTotal),
      })
      .eq("id", order.id);
    setSaving(false);
    if (uErr) {
      setError(uErr.message);
      return;
    }
    setOrder({
      ...order,
      garment_type: garmentType,
      lining,
      rush,
      due_date: dueDate || null,
      fitting_date: fittingDate || null,
      notes: notes.trim() || null,
      price: typedTotal === "" ? null : Number(typedTotal),
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  }

  async function deleteOrder() {
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !order) return;
    setSaving(true);
    const { error: dErr } = await supabase.from("orders").delete().eq("id", order.id);
    setSaving(false);
    if (dErr) {
      setError(dErr.message);
      setConfirmDelete(false);
      return;
    }
    router.push("/orders");
  }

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

  if (!order) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-5">
        <h1 className="text-[28px] leading-tight font-extrabold tracking-tight">Order</h1>
        <div className="tape w-40 mt-2" aria-hidden="true" />
        <div className="bg-card border border-line rounded-2xl p-4 mt-5">
          <p className="text-sm font-semibold">Order not found.</p>
          <Link href="/orders" className="text-sm font-semibold text-plum mt-2 inline-block">
            Back to orders
          </Link>
        </div>
      </div>
    );
  }

  const prev = prevStatus(order.status);
  const stageIdx = ORDER_STATUSES.indexOf(order.status);
  const next = stageIdx < ORDER_STATUSES.length - 1 ? ORDER_STATUSES[stageIdx + 1] : null;
  const days = order.due_date ? daysLeftLabel(order.due_date, todayISO()) : null;

  const allPayments = invoices.flatMap((inv) => inv.payments ?? []);
  const paid = paidTotal(allPayments);
  const invoicedTotal = invoices.reduce((s, inv) => s + Number(inv.total), 0);
  const outstanding = invoicedTotal - paid;

  return (
    <div className="mx-auto max-w-3xl px-4 py-5">
      <h1 className="text-[28px] leading-tight font-extrabold tracking-tight truncate mt-1">
        <Link
          href={`/customers/${order.customer_id}`}
          className="inline-flex items-center min-h-11"
        >
          {customerName(order)}
        </Link>
      </h1>
      <div className="tape w-40 mt-2" aria-hidden="true" />
      {order.order_no && (
        <p className="text-[13px] font-medium text-muted mt-2 tabular-nums">{order.order_no}</p>
      )}
      {(order.rush || days) && (
        <div className="flex flex-wrap gap-2 mt-3">
          {order.rush && (
            <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-rush-soft text-rush">
              Rush
            </span>
          )}
          {days && (
            <span
              className={`px-2 py-0.5 rounded-full text-xs font-semibold ${daysBadgeClass(days.tone)}`}
            >
              {days.text}
            </span>
          )}
        </div>
      )}

      {error && <p className="text-sm text-rush mt-4">{error}</p>}

      <section className="mt-6 bg-card border border-line rounded-2xl p-4">
        <p className="text-[13px] font-medium text-muted">Stage</p>
        <p className="text-lg font-bold">{STATUS_LABELS[order.status]}</p>
        <div className="flex gap-3 mt-3">
          {prev && (
            <button
              type="button"
              onClick={() => void moveStage(prev)}
              disabled={busyStatus}
              className="flex-1 h-[52px] rounded-full border border-line-strong bg-card text-ink text-base font-semibold hover:bg-plum-soft disabled:opacity-50"
            >
              ‹ Back
            </button>
          )}
          {next && (
            <button
              type="button"
              onClick={() => void moveStage(next)}
              disabled={busyStatus}
              className="flex-1 h-[52px] rounded-full bg-plum text-white text-base font-semibold hover:bg-plum-dark disabled:opacity-50"
            >
              {busyStatus ? "Saving…" : "Next ›"}
            </button>
          )}
        </div>
      </section>

      <form onSubmit={saveChanges} className="mt-6 bg-card border border-line rounded-2xl p-4 space-y-4">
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
            Rush
          </button>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor="o-due" className="text-[13px] font-medium text-muted">Due date</label>
            <span className="text-[13px] font-medium text-muted">{fmtDate(dueDate)}</span>
          </div>
          <input
            id="o-due"
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="h-[52px] w-full rounded-xl border-[1.5px] border-line px-4 text-base font-medium bg-card focus:border-plum outline-none focus-visible:ring-2 focus-visible:ring-plum/30"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor="o-fitting" className="text-[13px] font-medium text-muted">Fitting date</label>
            <span className="text-[13px] font-medium text-muted">{fmtDate(fittingDate)}</span>
          </div>
          <input
            id="o-fitting"
            type="date"
            value={fittingDate}
            onChange={(e) => setFittingDate(e.target.value)}
            className="h-[52px] w-full rounded-xl border-[1.5px] border-line px-4 text-base font-medium bg-card focus:border-plum outline-none focus-visible:ring-2 focus-visible:ring-plum/30"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="o-total" className="block text-[13px] font-medium text-muted">Total price (RM)</label>
          <input
            id="o-total"
            type="text"
            inputMode="decimal"
            value={typedTotal}
            onChange={(e) => setTypedTotal(e.target.value)}
            placeholder="e.g. 80"
            className={`h-[52px] w-full rounded-xl border-[1.5px] px-4 text-lg font-medium outline-none focus-visible:ring-2 focus-visible:ring-plum/30 ${
              totalError ? "border-rush" : "border-line focus:border-plum"
            }`}
          />
          {totalError && <p className="text-[13px] text-rush">Enter a number, e.g. 120</p>}
          {typedTotal !== "" && Number(typedTotal) !== usualTotal && (
            <button
              type="button"
              onClick={() => setTypedTotal(String(usualTotal))}
              className="h-11 px-4 rounded-full bg-plum-soft text-plum text-sm font-semibold"
            >
              Use usual price ({rm(usualTotal)})
            </button>
          )}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="o-notes" className="block text-[13px] font-medium text-muted">Notes</label>
          <textarea
            id="o-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            className="w-full rounded-xl border-[1.5px] border-line px-4 py-3 text-base font-medium focus:border-plum outline-none focus-visible:ring-2 focus-visible:ring-plum/30"
          />
        </div>

        {order.add_ons && order.add_ons.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-[13px] font-medium text-muted">Add-ons</p>
            <ul className="text-sm space-y-1">
              {order.add_ons.map((a) => (
                <li key={a.kind} className="flex justify-between gap-3">
                  <span className="truncate">
                    {ADD_ON_LABELS[a.kind as AddOnKind] ?? a.kind}
                    {a.details ? ` · ${a.details}` : ""}
                  </span>
                  <span className="shrink-0 tabular-nums">{rm(Number(a.price ?? 0))}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {(order.garment_type === "kurung_moden" || order.garment_type === "kurung_pahang") && (
          <Link
            href={`/cutting?customer=${order.customer_id}&garment=${order.garment_type}`}
            className="inline-flex items-center justify-center h-11 px-4 rounded-full border border-line-strong bg-card text-ink text-sm font-semibold"
          >
            Cutting sheet ›
          </Link>
        )}

        <button
          type="submit"
          disabled={saving || totalError}
          className="h-[52px] w-full rounded-[14px] bg-plum text-white text-base font-semibold hover:bg-plum-dark disabled:opacity-50"
        >
          {saving ? "Saving…" : saved ? "Saved." : "Save changes"}
        </button>

        <button
          type="button"
          onClick={() => (confirmDelete ? void deleteOrder() : setConfirmDelete(true))}
          disabled={saving}
          className="block w-full text-center text-sm font-semibold text-rush h-11 disabled:opacity-50"
        >
          {confirmDelete && !saving ? "Tap again to delete" : "Delete order"}
        </button>
      </form>

      <section className="mt-6">
        <h2 className="text-lg font-bold mb-3">Payments</h2>
        <div className="bg-card border border-line rounded-2xl px-4 py-3.5 divide-y divide-line">
          {invoices.length === 0 ? (
            <p className="text-sm text-muted">No invoice yet.</p>
          ) : (
            invoices.map((inv) => (
              <div key={inv.id} className="py-2 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                <span className="text-sm font-medium truncate tabular-nums">{inv.number}</span>
                <span className="shrink-0 text-sm text-muted tabular-nums">
                  {rm(balance(inv, inv.payments ?? []))} left
                </span>
              </div>
            ))
          )}
          {invoices.length > 0 && (
            <div className="pt-2 flex justify-between text-sm">
              <span className="text-muted">Paid so far</span>
              <span className="font-semibold tabular-nums">{rm(paid)}</span>
            </div>
          )}
          {invoices.length > 0 && (
            <div className="pt-2 flex justify-between text-sm">
              <span className="text-muted">Balance</span>
              <span className={`font-semibold tabular-nums ${outstanding > 0 ? "text-late" : "text-ok"}`}>
                {rm(outstanding)}
              </span>
            </div>
          )}
        </div>
        <Link
          href="/invoices"
          className="inline-flex items-center h-11 px-4 mt-3 rounded-full border border-line-strong bg-card text-ink text-sm font-semibold"
        >
          Open invoices
        </Link>
      </section>
    </div>
  );
}
