"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { STATUS_LABELS, customerName, type Order, type OrderStatus } from "@/lib/orders";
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
      <div className="mx-auto max-w-3xl px-4 py-10">
        <h1 className="text-2xl font-semibold mb-3">Invoices</h1>
        <p className="text-sm text-amber-900 bg-amber-50 border border-amber-300 rounded-lg p-4">
          Supabase is not configured. Add keys to <code>.env.local</code>.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <div className="flex items-center justify-between mb-3">
        <h1 className="text-2xl font-semibold">Invoices</h1>
        <button
          onClick={() => setShowForm((v) => !v)}
          disabled={invoicable.length === 0}
          className="rounded-full bg-neutral-900 text-white px-4 py-2 text-sm font-medium hover:bg-neutral-700 disabled:opacity-40"
        >
          {showForm ? "Close" : "+ New invoice"}
        </button>
      </div>

      {error && <p className="text-sm text-red-600 mb-3">{error}</p>}

      {showForm && (
        <form onSubmit={createInvoice} className="mb-6 rounded-lg border border-neutral-200 bg-white p-4 space-y-3">
          <select
            value={orderId}
            onChange={(e) => pickOrder(e.target.value)}
            required
            className="w-full rounded-md border border-neutral-300 px-3 py-2 text-base bg-white"
          >
            <option value="">Choose order…</option>
            {invoicable.map((o) => (
              <option key={o.id} value={o.id}>
                {customerName(o)} — {GARMENT_LABELS[o.garment_type] ?? "Garment"} — {STATUS_LABELS[o.status]}
              </option>
            ))}
          </select>
          <input
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            value={total}
            onChange={(e) => setTotal(e.target.value)}
            placeholder="Total (RM)"
            required
            className="w-full rounded-md border border-neutral-300 px-3 py-2 text-base"
          />
          <input
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            value={deposit}
            onChange={(e) => setDeposit(e.target.value)}
            placeholder="Deposit due (RM) — 50% suggested"
            className="w-full rounded-md border border-neutral-300 px-3 py-2 text-base"
          />
          <button
            type="submit"
            disabled={saving || !orderId}
            className="w-full rounded-md bg-neutral-900 text-white py-2.5 text-base font-medium disabled:opacity-50"
          >
            {saving ? "Saving…" : "Create invoice"}
          </button>
        </form>
      )}

      {payFor && (
        <form onSubmit={recordPayment} className="mb-6 rounded-lg border border-green-300 bg-green-50 p-4 space-y-3">
          <p className="text-sm font-medium">
            Record payment for {payFor.number} — balance {rm(balance(payFor, payFor.payments ?? []))}
          </p>
          <input
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            value={payAmount}
            onChange={(e) => setPayAmount(e.target.value)}
            placeholder="Amount (RM)"
            required
            className="w-full rounded-md border border-neutral-300 px-3 py-2 text-base"
          />
          <select
            value={payMethod}
            onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
            className="w-full rounded-md border border-neutral-300 px-3 py-2 text-base bg-white"
          >
            {PAYMENT_METHODS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
          <div className="flex gap-2">
            <button type="submit" className="flex-1 rounded-md bg-green-700 text-white py-2.5 text-base font-medium">
              Save payment
            </button>
            <button
              type="button"
              onClick={() => setPayFor(null)}
              className="rounded-md border border-neutral-300 bg-white px-4 py-2.5 text-base"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <p className="text-neutral-500">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="text-neutral-500">
          No invoices yet. Create an order first, then tap + New invoice.
        </p>
      ) : (
        <ul className="space-y-3">
          {rows.map((row) => {
            const payments = row.payments ?? [];
            const cust = orderCustomer(row);
            const bal = balance(row, payments);
            const depositPaid = paidTotal(payments) >= Number(row.deposit_due) && Number(row.deposit_due) > 0;
            return (
              <li key={row.id} className="rounded-lg border border-neutral-200 bg-white p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium">{row.number}</p>
                    <p className="text-sm text-neutral-500">
                      {cust.name} · {GARMENT_LABELS[row.orders?.garment_type] ?? "Garment"} · {rm(row.total)}
                    </p>
                    <p className={`text-sm ${bal <= 0 ? "text-green-700" : "text-neutral-600"}`}>
                      {bal <= 0 ? "Paid in full ✓" : `Deposit ${rm(row.deposit_due)} · Balance ${rm(bal)}`}
                    </p>
                  </div>
                  <div className="flex flex-col gap-2 shrink-0">
                    <a
                      href={waHref(
                        cust.phone,
                        invoiceMessage(row, payments, cust.name, {
                          garmentType: row.orders?.garment_type ?? null,
                          dueDate: row.orders?.due_date ?? null,
                        })
                      )}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-full bg-green-600 text-white px-3 py-1.5 text-sm font-medium text-center"
                    >
                      Share on WhatsApp
                    </a>
                    {bal > 0 && (
                      <button
                        onClick={() => {
                          setPayFor(row);
                          setPayAmount(String(bal));
                        }}
                        className="rounded-full border border-neutral-300 px-3 py-1.5 text-sm font-medium hover:bg-neutral-100"
                      >
                        {depositPaid ? "Record balance" : "Record deposit"}
                      </button>
                    )}
                  </div>
                </div>
                {payments.length > 0 && (
                  <p className="mt-2 text-xs text-neutral-400">
                    Paid so far: {payments.map((p) => `${p.kind} ${rm(p.amount)} (${p.method})`).join(", ")}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <p className="mt-6 text-sm text-neutral-400">
        Orders live on the <Link href="/orders" className="underline">Orders page</Link>.
      </p>
    </div>
  );
}
