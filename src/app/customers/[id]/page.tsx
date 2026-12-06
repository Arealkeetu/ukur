"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { getSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { MEASUREMENTS, needsRemeasure } from "@/lib/measurements";
import type { Customer, MeasurementSet } from "@/lib/types";

const dateFmt = new Intl.DateTimeFormat("en-MY", { day: "numeric", month: "short", year: "numeric" });

function fmtDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  return dateFmt.format(new Date(`${iso}T00:00:00`));
}

// Inches, quarters allowed (e.g. 36.75). Accept what she types, check after.
function parseInches(raw: string): number | null {
  const n = Number(raw);
  if (Number.isNaN(n) || n < 0) return null;
  return n;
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
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Measurement form state (blank = new set).
  const [values, setValues] = useState<Record<string, string>>({});
  const [takenAt, setTakenAt] = useState<string>("");
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setTakenAt(new Date().toISOString().slice(0, 10)), 0);
    return () => clearTimeout(t);
  }, []);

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
    setLoading(false);
  }

  useEffect(() => {
    void (async () => {
      await fetchAll();
    })();
  }, [id]);

  async function saveMeasurements(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setSaving(false);
      return;
    }
    // Keep only filled fields; numbers in inches, quarters allowed.
    const cleaned: Record<string, number> = {};
    for (const { key } of MEASUREMENTS) {
      const raw = (values[key] ?? "").trim();
      if (raw === "") continue;
      const n = Number(raw);
      if (!Number.isNaN(n)) cleaned[key] = n;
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
      // Any number is fine; quarters like 36.75 land exactly.
      if (parseInches(raw) === null) errs[key] = true;
    }
    return errs;
  }, [values]);
  const hasFieldErrors = Object.keys(fieldErrors).length > 0;

  const newest = sets[0];
  const remeasure = newest ? needsRemeasure(newest.taken_at) : false;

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

      {customer.notes && (
        <p className="mt-5 bg-card border border-line rounded-2xl px-4 py-3.5 text-sm text-muted">
          {customer.notes}
        </p>
      )}

      {remeasure && (
        <div className="mt-5 rounded-2xl bg-late-soft border border-line px-4 py-3.5 text-sm text-late">
          Re-measure? Last measurements are from {fmtDate(newest.taken_at)} — more than 2 months ago.
        </div>
      )}

      <section className="mt-6">
        <h2 className="text-lg font-bold mb-3">Measurements</h2>

        {showForm && (
          <form onSubmit={saveMeasurements} className="mb-4 bg-card border border-line rounded-2xl p-4">
            <div className="tape w-full mb-4" aria-hidden="true" />
            <div className="flex items-center justify-between gap-3 mb-4">
              <p className="text-[13px] font-medium text-muted">
                {filledCount}/{MEASUREMENTS.length} filled · inches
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
                      className={`h-[52px] w-full rounded-xl border-[1.5px] px-4 pr-10 text-lg font-medium outline-none focus-visible:ring-2 focus-visible:ring-plum/30 ${
                        fieldErrors[key] ? "border-rush" : "border-line focus:border-plum"
                      }`}
                    />
                    <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[13px] font-medium text-muted pointer-events-none">
                      in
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
                    <span className="font-medium tabular-nums">{v != null ? `${v} in` : "—"}</span>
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
                        {label} <span className="font-medium tabular-nums">{s.values[key]} in</span>
                      </span>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          </details>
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
