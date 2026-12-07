"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { STATUS_LABELS, customerName, type Order, type OrderStatus } from "@/lib/orders";
import { fmtDate } from "@/lib/dates";
import { GARMENT_LABELS, PAYMENT_METHODS, rm, type PaymentMethod } from "@/lib/pricing";
import {
  paidTotal,
  balance,
  invoiceMessage,
  waHref,
  type Invoice,
  type Payment,
} from "@/lib/invoice";

type InvoiceRow = Invoice & {
  orders: Order & { customers?: { name: string; phone?: string | null } | null };
  payments?: Payment[];
};

const chip = "h-11 px-4 rounded-full text-sm font-semibold";

// issued_at / paid_at are timestamptz; fmtDate() wants "YYYY-MM-DD", so format
// in her local time first (never new Date("YYYY-MM-DD") — that's UTC).
function localDay(ts: string): string {
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return "";
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function orderCustomer(row: InvoiceRow): { name: string; phone: string | null } {
  const cust = row.orders?.customers;
  return { name: cust?.name ?? "?", phone: cust?.phone ?? null };
}

export default function InvoicesPage() {
  const [rows, setRows] = useState<InvoiceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [invoicable, setInvoicable] = useState<Order[]>([]);
  const [orderId, setOrderId] = useState("");
  const [total, setTotal] = useState("");
  const [deposit, setDeposit] = useState("");
  const [saving, setSaving] = useState(false);
  const [payFor, setPayFor] = useState<InvoiceRow | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState<PaymentMethod>("cash");

  async function fetchAll() {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setLoading(false);
      return;
    }
    const { data, error } = await supabase
      .from("invoices")
      .select("*, orders(*, customers(name, phone)), payments(*)");
    if (error) setError(error.message);
    else setRows((data as InvoiceRow[]) ?? []);

    // Orders that can be invoiced: not collected and no invoice yet.
    const { data: allOrders } = await supabase
      .from("orders")
      .select("*, customers(name, phone)");
    const invoiced = new Set(((data as InvoiceRow[]) ?? []).map((r) => r.order_id));
    setInvoicable(
      ((allOrders as Order[]) ?? []).filter(
        (o) => o.status !== "collected" && !invoiced.has(o.id)
      )
    );
    setLoading(false);
  }

  useEffect(() => {
    void (async () => {
      await fetchAll();
    })();
  }, []);

  // Choosing an order fills in its price and suggests a 50% deposit.
  function pickOrder(id: string) {
    setOrderId(id);
    const order = invoicable.find((o) => o.id === id);
    if (order && order.price != null) {
      setTotal(String(order.price));
      setDeposit(String(Math.round(order.price * 50) / 100));
    } else {
      setTotal("");
      setDeposit("");
    }
  }

  async function createInvoice(e: React.FormEvent) {
    e.preventDefault();
    if (!orderId || !total) return;
    setSaving(true);
    setError(null);
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    // Next invoice number: INV-2026-0001 style, computed client-side from existing rows.
    const yr = new Date().getFullYear();
    const { data: existing } = await supabase
      .from("invoices")
      .select("number");
    const nums = ((existing as { number: string }[]) ?? [])
      .map((r) => Number(r.number.split("-")[2]))
      .filter((n) => !Number.isNaN(n));
    const number = `INV-${yr}-${String(Math.max(0, ...nums) + 1).padStart(4, "0")}`;

    const { error } = await supabase.from("invoices").insert({
      order_id: orderId,
      number,
      total: Number(total),
      deposit_due: Number(deposit) || 0,
    });
    setSaving(false);
    if (error) {
      setError(error.message);
      return;
    }
    // Move the order to 'invoiced' if it hasn't got that far yet.
    const order = invoicable.find((o) => o.id === orderId);
    if (order) {
      const idx = (["consult", "measured"] as OrderStatus[]).indexOf(order.status);
      if (idx >= 0) {
        await supabase.from("orders").update({ status: "invoiced" }).eq("id", orderId);
      }
    }
    setShowForm(false);
    setOrderId("");
    setTotal("");
    setDeposit("");
    void fetchAll();
  }

  async function recordPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!payFor || !payAmount) return;
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    const kind: Payment["kind"] =
      paidTotal(payFor.payments ?? []) >= Number(payFor.deposit_due) ? "balance" : "deposit";
    const { error } = await supabase.from("payments").insert({
      invoice_id: payFor.id,
      kind,
      amount: Number(payAmount),
      method: payMethod,
    });
    if (error) {
      setError(error.message);
      return;
    }
    // Deposit paid moves the order forward.
    if (kind === "deposit") {
      await supabase.from("orders").update({ status: "deposit_paid" }).eq("id", payFor.order_id);
    }
    setPayFor(null);
    setPayAmount("");
    void fetchAll();
  }

  if (!isSupabaseConfigured) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-5">
        <h1 className="text-[28px] leading-tight font-extrabold tracking-tight">Invoices</h1>
        <div className="tape w-40 mt-2" aria-hidden="true" />
        <p className="text-sm text-late bg-late-soft border border-line rounded-2xl p-4 mt-4">
          Supabase is not configured. Add keys to <code>.env.local</code>.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-5">
      <h1 className="text-[28px] leading-tight font-extrabold tracking-tight">Invoices</h1>
      <div className="tape w-40 mt-2" aria-hidden="true" />

      {error && <p className="text-sm text-rush mt-4">{error}</p>}

      {showForm && (
        <form onSubmit={createInvoice} className="mt-5 bg-card border border-line rounded-2xl p-4 space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="i-order" className="block text-[13px] font-medium text-muted">Order</label>
            <select
              id="i-order"
              value={orderId}
              onChange={(e) => pickOrder(e.target.value)}
              required
              className="h-[52px] w-full rounded-xl border-[1.5px] border-line px-4 text-lg font-medium bg-card focus:border-plum outline-none focus-visible:ring-2 focus-visible:ring-plum/30"
            >
              <option value="">Choose order…</option>
              {invoicable.map((o) => (
                <option key={o.id} value={o.id}>
                  {customerName(o)} — {GARMENT_LABELS[o.garment_type] ?? "Garment"} — {STATUS_LABELS[o.status]}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="i-total" className="block text-[13px] font-medium text-muted">Total (RM)</label>
            <input
              id="i-total"
              type="text"
              inputMode="decimal"
              value={total}
              onChange={(e) => setTotal(e.target.value)}
              placeholder="e.g. 80.00"
              required
              className="h-[52px] w-full rounded-xl border-[1.5px] border-line px-4 text-lg font-medium focus:border-plum outline-none focus-visible:ring-2 focus-visible:ring-plum/30"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="i-deposit" className="block text-[13px] font-medium text-muted">
              Deposit due (RM) — 50% suggested
            </label>
            <input
              id="i-deposit"
              type="text"
              inputMode="decimal"
              value={deposit}
              onChange={(e) => setDeposit(e.target.value)}
              placeholder="e.g. 40.00"
              className="h-[52px] w-full rounded-xl border-[1.5px] border-line px-4 text-lg font-medium focus:border-plum outline-none focus-visible:ring-2 focus-visible:ring-plum/30"
            />
          </div>
          <button
            type="submit"
            disabled={saving || !orderId}
            className="h-[52px] w-full rounded-[14px] bg-plum text-white text-base font-semibold hover:bg-plum-dark disabled:opacity-50"
          >
            {saving ? "Saving…" : "Create invoice"}
          </button>
        </form>
      )}

      {payFor && (
        <form onSubmit={recordPayment} className="mt-5 bg-ok-soft border border-line rounded-2xl p-4 space-y-4">
          <p className="text-sm font-semibold">
            Record payment for {payFor.number} — balance{" "}
            <span className="tabular-nums">{rm(balance(payFor, payFor.payments ?? []))}</span>
          </p>
          <div className="space-y-1.5">
            <label htmlFor="i-amount" className="block text-[13px] font-medium text-muted">Amount (RM)</label>
            <input
              id="i-amount"
              type="text"
              inputMode="decimal"
              value={payAmount}
              onChange={(e) => setPayAmount(e.target.value)}
              placeholder="e.g. 40.00"
              required
              className="h-[52px] w-full rounded-xl border-[1.5px] border-line px-4 text-lg font-medium focus:border-plum outline-none focus-visible:ring-2 focus-visible:ring-plum/30"
            />
          </div>
          <div className="space-y-1.5">
            <p className="text-[13px] font-medium text-muted">Method</p>
            <div className="flex flex-wrap gap-2">
              {PAYMENT_METHODS.map((m) => (
                <button
                  key={m.value}
                  type="button"
                  onClick={() => setPayMethod(m.value)}
                  aria-pressed={payMethod === m.value}
                  className={`${chip} ${
                    payMethod === m.value ? "bg-plum-soft text-plum" : "border border-line-strong bg-card text-ink"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
          <button
            type="submit"
            className="h-[52px] w-full rounded-[14px] bg-plum text-white text-base font-semibold hover:bg-plum-dark"
          >
            Save payment
          </button>
          <button
            type="button"
            onClick={() => setPayFor(null)}
            className={`h-11 w-full ${chip} border border-line-strong bg-card text-ink`}
          >
            Cancel
          </button>
        </form>
      )}

      {loading ? (
        <p className="text-muted mt-5">Loading…</p>
      ) : rows.length === 0 ? (
        <div className="bg-card border border-line rounded-2xl p-4 mt-5">
          <p className="text-sm font-semibold">No invoices yet.</p>
          <p className="text-[13px] font-medium text-muted mt-1">
            Create an order first, then tap New invoice.
          </p>
        </div>
      ) : (
        <ul className="space-y-3 mt-5">
          {rows.map((row) => {
            const payments = row.payments ?? [];
            const cust = orderCustomer(row);
            const bal = balance(row, payments);
            const depositPaid = paidTotal(payments) >= Number(row.deposit_due) && Number(row.deposit_due) > 0;
            return (
              <li key={row.id} className="bg-card border border-line rounded-2xl p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium tabular-nums">
                      {row.number}
                      <span className="text-muted"> · {fmtDate(localDay(row.issued_at))}</span>
                    </p>
                    <p className="text-sm text-muted truncate">
                      <Link
                        href={`/orders/${row.order_id}`}
                        className="font-semibold text-plum"
                      >
                        {cust.name}
                      </Link>
                      {" · "}
                      {GARMENT_LABELS[row.orders?.garment_type] ?? "Garment"} ·{" "}
                      <span className="tabular-nums">{rm(row.total)}</span>
                    </p>
                    <p className="text-sm">
                      {bal <= 0 ? (
                        <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-ok-soft text-ok">
                          Paid in full
                        </span>
                      ) : (
                        <span className="tabular-nums text-muted">
                          Deposit {rm(row.deposit_due)} · Balance {rm(bal)}
                        </span>
                      )}
                    </p>
                  </div>
                  <div className="flex flex-col gap-2 shrink-0">
                    <a
                      href={waHref(
                        cust.phone,
                        invoiceMessage(row, payments, cust.name, {
                          garmentType: row.orders?.garment_type ?? null,
                          dueDate: row.orders?.due_date ? fmtDate(row.orders.due_date) : null,
                        })
                      )}
                      target="_blank"
                      rel="noreferrer"
                      className="h-11 px-4 rounded-full bg-whatsapp text-white text-sm font-semibold flex items-center justify-center"
                    >
                      WhatsApp
                    </a>
                    {bal > 0 && (
                      <button
                        onClick={() => {
                          setPayFor(row);
                          setPayAmount(String(bal));
                        }}
                        className="h-11 px-4 rounded-full border border-line-strong bg-card text-ink text-sm font-semibold"
                      >
                        {depositPaid ? "Record balance" : "Record deposit"}
                      </button>
                    )}
                  </div>
                </div>
                  {payments.length > 0 && (
                    <p className="mt-2 text-[13px] font-medium text-muted tabular-nums">
                      Paid so far:{" "}
                      {payments.map((p) => `${p.kind} ${rm(p.amount)} (${p.method}) ${fmtDate(localDay(p.paid_at))}`).join(", ")}
                    </p>
                  )}
              </li>
            );
          })}
        </ul>
      )}

      <p className="mt-6 text-sm text-muted">
        Orders live on the <Link href="/orders" className="font-semibold text-plum">Orders page</Link>.
      </p>

      {!showForm && (
        <button
          onClick={() => setShowForm(true)}
          disabled={invoicable.length === 0}
          className="h-[52px] w-full rounded-[14px] bg-plum text-white text-base font-semibold hover:bg-plum-dark disabled:opacity-50 mt-6"
        >
          New invoice
        </button>
      )}
    </div>
  );
}
