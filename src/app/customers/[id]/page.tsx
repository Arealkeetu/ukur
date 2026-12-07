"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { getSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { MEASUREMENTS, needsRemeasure, fromInput, toDisplay, type Unit } from "@/lib/measurements";
import { fmtDate, daysLeftLabel } from "@/lib/dates";
import { STATUS_LABELS, isActive, todayISO, type Order } from "@/lib/orders";
import { GARMENT_LABELS } from "@/lib/pricing";
import type { Customer, MeasurementSet } from "@/lib/types";

const UNIT_STORAGE_KEY = "ukur-unit";

// What she typed in `unit` → what she'd see in `to`. Empty and unparsable
// input is left alone; valid numbers convert.
function convertTyped(raw: string, unit: Unit, to: Unit): string {
  const trimmed = raw.trim();
  if (trimmed === "") return raw;
  const n = Number(trimmed);
  if (Number.isNaN(n)) return raw;
  return toDisplay(unit === "in" ? n : n / 2.54, to);
}

// useParams() is runtime-only, so the page streams in after prerender.
export default function CustomerDetailPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-3xl px-4 py-5 text-muted">Loading…</div>}>
      <CustomerDetail />
    </Suspense>
  );
}

function CustomerDetail() {
  const { id } = useParams<{ id: string }>();
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [sets, setSets] = useState<MeasurementSet[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Measurement form state (blank = new set).
  const [values, setValues] = useState<Record<string, string>>({});
  const [takenAt, setTakenAt] = useState<string>("");
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);

  // in/cm choice: stored in localStorage, read after mount (SSR-safe).
  const [unit, setUnit] = useState<Unit>("in");
  const [unitReady, setUnitReady] = useState(false);

  // Inline "Edit details" form.
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [showEdit, setShowEdit] = useState(false);
  const [savingDetails, setSavingDetails] = useState(false);
  const [savedDetails, setSavedDetails] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setTakenAt(new Date().toISOString().slice(0, 10)), 0);
    return () => clearTimeout(t);
  }, []);

  // Read the saved unit once, then keep the choice in localStorage.
  useEffect(() => {
    const saved = window.localStorage.getItem(UNIT_STORAGE_KEY);
    if (saved === "cm" || saved === "in") setUnit(saved);
    setUnitReady(true);
  }, []);

  function switchUnit(next: Unit) {
    if (next === unit) return;
    setValues((v) => {
      const converted: Record<string, string> = {};
      for (const { key } of MEASUREMENTS) {
        converted[key] = convertTyped(v[key] ?? "", unit, next);
      }
      return converted;
    });
    setUnit(next);
    try {
      window.localStorage.setItem(UNIT_STORAGE_KEY, next);
    } catch {
      // Private mode etc. — the choice just won't persist.
    }
  }

  async function fetchAll() {
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !id) {
      setLoading(false);
      return;
    }
    const { data: cust, error: cErr } = await supabase
      .from("customers")
      .select("*")
      .eq("id", id)
      .single();
    if (cErr) setError(cErr.message);
    else setCustomer(cust as Customer);

    const { data: ms, error: mErr } = await supabase
      .from("measurement_sets")
      .select("*")
      .eq("customer_id", id)
      .order("taken_at", { ascending: false });
    if (mErr) setError(mErr.message);
    else setSets((ms as MeasurementSet[]) ?? []);

    const { data: os, error: oErr } = await supabase
      .from("orders")
      .select("*")
      .eq("customer_id", id)
      .order("created_at", { ascending: false });
    if (oErr) setError(oErr.message);
    else setOrders((os as Order[]) ?? []);
    setLoading(false);
  }

  useEffect(() => {
    void (async () => {
      await fetchAll();
    })();
  }, [id]);

  function startEdit() {
    setEditName(customer?.name ?? "");
    setEditPhone(customer?.phone ?? "");
    setEditNotes(customer?.notes ?? "");
    setSavedDetails(false);
    setShowEdit(true);
  }

  async function saveDetails(e: React.FormEvent) {
    e.preventDefault();
    if (!editName.trim()) return;
    setSavingDetails(true);
    setError(null);
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setSavingDetails(false);
      return;
    }
    const { error } = await supabase
      .from("customers")
      .update({
        name: editName.trim(),
        phone: editPhone.trim() || null,
        notes: editNotes.trim() || null,
      })
      .eq("id", id);
    setSavingDetails(false);
    if (error) {
      setError(error.message);
      return;
    }
    setShowEdit(false);
    setSavedDetails(true);
    void fetchAll();
  }

  async function saveMeasurements(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setSaving(false);
      return;
    }
    // Keep only filled fields; always stored in inches, quarters allowed.
    const cleaned: Record<string, number> = {};
    for (const { key } of MEASUREMENTS) {
      const raw = (values[key] ?? "").trim();
      if (raw === "") continue;
      const inches = fromInput(raw, unit);
      if (inches != null) cleaned[key] = inches;
    }
    const { error } = await supabase.from("measurement_sets").insert({
      customer_id: id,
      values: cleaned,
      taken_at: takenAt || null,
    });
    setSaving(false);
    if (error) {
      setError(error.message);
      return;
    }
    setValues({});
    setShowForm(false);
    void fetchAll();
  }

  const filledCount = useMemo(
    () => MEASUREMENTS.filter((m) => (values[m.key] ?? "").trim() !== "").length,
    [values]
  );

  const fieldErrors = useMemo(() => {
    const errs: Record<string, boolean> = {};
    for (const { key } of MEASUREMENTS) {
      const raw = (values[key] ?? "").trim();
      if (raw === "") continue;
      // Any positive number is fine; cm is converted back to inches on save.
      if (fromInput(raw, unit) === null) errs[key] = true;
    }
    return errs;
  }, [values, unit]);
  const hasFieldErrors = Object.keys(fieldErrors).length > 0;

  const newest = sets[0];
  const remeasure = newest ? needsRemeasure(newest.taken_at) : false;
  const activeOrders = orders.filter(isActive);
  const pastOrders = orders.filter((o) => !isActive(o));
  const today = todayISO();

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

  if (!customer) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-5">
        <h1 className="text-[28px] leading-tight font-extrabold tracking-tight">Customer</h1>
        <div className="tape w-40 mt-2" aria-hidden="true" />
        <div className="bg-card border border-line rounded-2xl p-4 mt-5">
          <p className="text-sm font-semibold">Customer not found.</p>
          <Link href="/customers" className="text-sm font-semibold text-plum mt-2 inline-block">
            Back to customers
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-5">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[28px] leading-tight font-extrabold tracking-tight truncate">{customer.name}</h1>
          {customer.phone && <p className="text-sm text-muted tabular-nums">{customer.phone}</p>}
        </div>
        {customer.phone && (
          <a
            href={`https://wa.me/${customer.phone.replace(/\D/g, "")}`}
            target="_blank"
            rel="noreferrer"
            className="shrink-0 h-11 px-4 rounded-full bg-whatsapp text-white text-sm font-semibold flex items-center"
          >
            Chat
          </a>
        )}
      </div>
      <div className="tape w-40 mt-2" aria-hidden="true" />
      <div className="mt-3">
        {showEdit ? (
          <form onSubmit={saveDetails} className="bg-card border border-line rounded-2xl p-4 space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="e-name" className="block text-[13px] font-medium text-muted">Name</label>
              <input
                id="e-name"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                placeholder="Name"
                required
                className="h-[52px] w-full rounded-xl border-[1.5px] border-line px-4 text-lg font-medium focus:border-plum outline-none focus-visible:ring-2 focus-visible:ring-plum/30"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="e-phone" className="block text-[13px] font-medium text-muted">WhatsApp number</label>
              <input
                id="e-phone"
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                placeholder="e.g. 60123456789"
                inputMode="tel"
                className="h-[52px] w-full rounded-xl border-[1.5px] border-line px-4 text-lg font-medium focus:border-plum outline-none focus-visible:ring-2 focus-visible:ring-plum/30"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="e-notes" className="block text-[13px] font-medium text-muted">Notes (optional)</label>
              <textarea
                id="e-notes"
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                placeholder="Notes"
                rows={2}
                className="w-full rounded-xl border-[1.5px] border-line px-4 py-3 text-base font-medium focus:border-plum outline-none focus-visible:ring-2 focus-visible:ring-plum/30"
              />
            </div>
            {error && <p className="text-[13px] text-rush">{error}</p>}
            <button
              type="submit"
              disabled={savingDetails}
              className="h-[52px] w-full rounded-[14px] bg-plum text-white text-base font-semibold hover:bg-plum-dark disabled:opacity-50"
            >
              {savingDetails ? "Saving…" : "Save details"}
            </button>
            <button
              type="button"
              onClick={() => setShowEdit(false)}
              className="h-11 w-full rounded-full border border-line-strong bg-card text-ink text-sm font-semibold"
            >
              Cancel
            </button>
          </form>
        ) : (
          <div className="flex items-center justify-between gap-3">
            {savedDetails && <p className="text-sm font-semibold text-ok">Saved.</p>}
            {!savedDetails && customer.notes && (
              <p className="min-w-0 flex-1 text-sm text-muted truncate">{customer.notes}</p>
            )}
            <button
              onClick={startEdit}
              className="shrink-0 h-11 px-4 rounded-full border border-line-strong bg-card text-ink text-sm font-semibold"
            >
              Edit details
            </button>
          </div>
        )}
      </div>

      {remeasure && (
        <div className="mt-5 rounded-2xl bg-late-soft border border-line px-4 py-3.5 text-sm text-late">
          Re-measure? Last measurements are from {fmtDate(newest.taken_at)} — more than 2 months ago.
        </div>
      )}

      <section className="mt-6">
        <div className="flex items-center justify-between gap-3 mb-3">
          <h2 className="text-lg font-bold">Measurements</h2>
          <div className="flex gap-2" role="group" aria-label="Unit">
            {(["in", "cm"] as const).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => switchUnit(u)}
                aria-pressed={unitReady && unit === u}
                disabled={!unitReady}
                className={`h-11 w-11 rounded-full text-sm font-semibold ${
                  unitReady && unit === u
                    ? "bg-plum-soft text-plum"
                    : "border border-line-strong bg-card text-ink"
                }`}
              >
                {u}
              </button>
            ))}
          </div>
        </div>

        {newest && (
          <Link
            href={`/cutting?customer=${id}`}
            className="inline-flex items-center h-11 px-4 mb-3 rounded-full border border-line-strong bg-card text-ink text-sm font-semibold"
          >
            Cutting sheet ›
          </Link>
        )}

        {showForm && (
          <form onSubmit={saveMeasurements} className="mb-4 bg-card border border-line rounded-2xl p-4">
            <div className="tape w-full mb-4" aria-hidden="true" />
            <div className="flex items-center justify-between gap-3 mb-4">
              <p className="text-[13px] font-medium text-muted">
                {filledCount}/{MEASUREMENTS.length} filled · {unit === "cm" ? "cm" : "inches"}
              </p>
              <input
                type="date"
                value={takenAt}
                onChange={(e) => setTakenAt(e.target.value)}
                className="h-11 rounded-xl border-[1.5px] border-line px-3 text-sm font-medium bg-card focus:border-plum outline-none focus-visible:ring-2 focus-visible:ring-plum/30"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              {MEASUREMENTS.map(({ key, label }) => (
                <div key={key}>
                  <label htmlFor={`m-${key}`} className="block text-[13px] font-medium text-muted mb-1">
                    {label}
                  </label>
                  <div className="relative">
                    <input
                      id={`m-${key}`}
                      type="text"
                      inputMode="decimal"
                      value={values[key] ?? ""}
                      onChange={(e) => setValues((v) => ({ ...v, [key]: e.target.value }))}
                      placeholder="—"
                      className={`h-[52px] w-full rounded-xl border-[1.5px] px-4 pr-12 text-lg font-medium outline-none focus-visible:ring-2 focus-visible:ring-plum/30 ${
                        fieldErrors[key] ? "border-rush" : "border-line focus:border-plum"
                      }`}
                    />
                    <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[13px] font-medium text-muted pointer-events-none">
                      {unit}
                    </span>
                  </div>
                  {fieldErrors[key] && (
                    <p className="text-[13px] text-rush mt-1">Enter a number, e.g. 36.75</p>
                  )}
                </div>
              ))}
            </div>
            {error && <p className="text-[13px] text-rush mt-3">{error}</p>}
            <button
              type="submit"
              disabled={saving || filledCount === 0 || hasFieldErrors}
              className="mt-4 h-[52px] w-full rounded-[14px] bg-plum text-white text-base font-semibold hover:bg-plum-dark disabled:opacity-50"
            >
              {saving ? "Saving…" : "Save measurements"}
            </button>
          </form>
        )}

        {newest ? (
          <div className="bg-card border border-line rounded-2xl p-4">
            <p className="text-[13px] font-medium text-muted mb-2">Latest — {fmtDate(newest.taken_at)}</p>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
              {MEASUREMENTS.map(({ key, label }) => {
                const v = newest.values?.[key];
                return (
                  <div key={key} className="flex justify-between border-b border-line py-0.5">
                    <span className="text-muted">{label}</span>
                    <span className="font-medium tabular-nums">
                      {v != null ? `${toDisplay(v, unit)} ${unit}` : "—"}
                    </span>
                  </div>
                );
              })}
            </div>
            {newest.values && Object.keys(newest.values).length === 0 && (
              <p className="text-sm text-muted mt-2">No values recorded in this set.</p>
            )}
          </div>
        ) : (
          !showForm && (
            <div className="bg-card border border-line rounded-2xl p-4">
              <p className="text-sm font-semibold">No measurements yet.</p>
              <p className="text-[13px] font-medium text-muted mt-1">Tap New set to record the first one.</p>
            </div>
          )
        )}

        {sets.length > 1 && (
          <details className="mt-3 bg-card border border-line rounded-2xl p-4">
            <summary className="text-sm font-semibold text-ink cursor-pointer">
              Past sets ({sets.length - 1})
            </summary>
            <ul className="mt-2 space-y-2">
              {sets.slice(1).map((s) => (
                <li key={s.id} className="text-sm border-b border-line pb-2">
                  <p className="text-muted mb-1">{fmtDate(s.taken_at)}</p>
                  <div className="flex flex-wrap gap-x-4 gap-y-1">
                    {MEASUREMENTS.filter(({ key }) => s.values?.[key] != null).map(({ key, label }) => (
                      <span key={key}>
                        {label}{" "}
                        <span className="font-medium tabular-nums">
                          {toDisplay(s.values[key], unit)} {unit}
                        </span>
                      </span>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>

      <section className="mt-6">
        <div className="flex items-center justify-between gap-3 mb-3">
          <h2 className="text-lg font-bold">Orders</h2>
          <Link
            href="/orders"
            className="shrink-0 h-11 px-4 rounded-full border border-line-strong bg-card text-ink text-sm font-semibold flex items-center"
          >
            New order
          </Link>
        </div>
        {orders.length === 0 ? (
          <div className="bg-card border border-line rounded-2xl p-4">
            <p className="text-sm font-semibold">No orders yet.</p>
            <p className="text-[13px] font-medium text-muted mt-1">Tap New order to start one.</p>
          </div>
        ) : (
          <ul className="divide-y divide-line bg-card border border-line rounded-2xl">
            {[...activeOrders, ...pastOrders].map((o) => {
              const dl = o.due_date ? daysLeftLabel(o.due_date, today) : null;
              return (
                <li key={o.id}>
                  <Link href={`/orders/${o.id}`} className="px-4 py-3.5 flex items-center gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium truncate">
                        {GARMENT_LABELS[o.garment_type] ?? "Garment"}
                        {o.order_no ? <span className="text-muted"> · {o.order_no}</span> : null}
                      </p>
                      <p className="text-sm text-muted">
                        <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-plum-soft text-muted">
                          {STATUS_LABELS[o.status]}
                        </span>
                        {o.due_date && (
                          <span className="tabular-nums">
                            {" "}
                            · Due {fmtDate(o.due_date)} · {dl?.text}
                          </span>
                        )}
                      </p>
                    </div>
                    <span className="shrink-0 text-muted text-lg" aria-hidden="true">›</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {!showForm && (
        <button
          onClick={() => setShowForm(true)}
          className="h-[52px] w-full rounded-[14px] bg-plum text-white text-base font-semibold hover:bg-plum-dark mt-6"
        >
          {newest ? "New set" : "Take measurements"}
        </button>
      )}
    </div>
  );
}
