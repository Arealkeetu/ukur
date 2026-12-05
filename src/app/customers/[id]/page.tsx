"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { getSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { MEASUREMENTS, needsRemeasure } from "@/lib/measurements";
import type { Customer, MeasurementSet } from "@/lib/types";

// useParams() is runtime-only, so the page streams in after prerender.
export default function CustomerDetailPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-3xl px-4 py-6 text-neutral-500">Loading…</div>}>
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

  const newest = sets[0];
  const remeasure = newest ? needsRemeasure(newest.taken_at) : false;

  if (!isSupabaseConfigured) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <p className="text-sm text-amber-900 bg-amber-50 border border-amber-300 rounded-lg p-4">
          Supabase is not configured. Add keys to <code>.env.local</code>.
        </p>
      </div>
    );
  }

  if (loading) {
    return <div className="mx-auto max-w-3xl px-4 py-6 text-neutral-500">Loading…</div>;
  }

  if (!customer) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-6">
        <p className="text-neutral-500 mb-4">Customer not found.</p>
        <Link href="/customers" className="text-sm underline">Back to customers</Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <div className="flex items-center justify-between gap-3 mb-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold truncate">{customer.name}</h1>
          {customer.phone && <p className="text-sm text-neutral-500">{customer.phone}</p>}
        </div>
        {customer.phone && (
          <a
            href={`https://wa.me/${customer.phone.replace(/\D/g, "")}`}
            target="_blank"
            rel="noreferrer"
            className="shrink-0 rounded-full bg-green-600 text-white px-4 py-2 text-sm font-medium"
          >
            Chat
          </a>
        )}
      </div>

      {customer.notes && (
        <p className="mb-4 rounded-lg border border-neutral-200 bg-white p-3 text-sm text-neutral-600">
          {customer.notes}
        </p>
      )}

      {remeasure && (
        <div className="mb-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          Re-measure? Last measurements are from {newest.taken_at} — more than 2 months ago.
        </div>
      )}

      <section className="mb-6">
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-lg font-semibold">Measurements</h2>
          <button
            onClick={() => setShowForm((v) => !v)}
            className="rounded-full bg-neutral-900 text-white px-4 py-2 text-sm font-medium hover:bg-neutral-700"
          >
            {showForm ? "Close" : newest ? "+ New set" : "+ Measure"}
          </button>
        </div>

        {showForm && (
          <form onSubmit={saveMeasurements} className="mb-4 rounded-lg border border-neutral-200 bg-white p-4">
            <div className="flex items-center justify-between mb-3">
              <p className="text-sm text-neutral-500">
                {filledCount}/{MEASUREMENTS.length} filled · inches
              </p>
              <input
                type="date"
                value={takenAt}
                onChange={(e) => setTakenAt(e.target.value)}
                className="rounded-md border border-neutral-300 px-2 py-1.5 text-sm bg-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              {MEASUREMENTS.map(({ key, label }) => (
                <label key={key} className="block">
                  <span className="block text-xs text-neutral-500 mb-1">{label}</span>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.25"
                    min="0"
                    value={values[key] ?? ""}
                    onChange={(e) => setValues((v) => ({ ...v, [key]: e.target.value }))}
                    placeholder="—"
                    className="w-full rounded-md border border-neutral-300 px-3 py-2.5 text-base"
                  />
                </label>
              ))}
            </div>
            {error && <p className="text-sm text-red-600 mt-2">{error}</p>}
            <button
              type="submit"
              disabled={saving || filledCount === 0}
              className="mt-4 w-full rounded-md bg-neutral-900 text-white py-2.5 text-base font-medium disabled:opacity-50"
            >
              {saving ? "Saving…" : "Save measurements"}
            </button>
          </form>
        )}

        {newest ? (
          <div className="rounded-lg border border-neutral-200 bg-white p-4">
            <p className="text-sm text-neutral-500 mb-2">Latest — {newest.taken_at}</p>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
              {MEASUREMENTS.map(({ key, label }) => {
                const v = newest.values?.[key];
                return (
                  <div key={key} className="flex justify-between border-b border-neutral-100 py-0.5">
                    <span className="text-neutral-500">{label}</span>
                    <span className="font-medium tabular-nums">{v != null ? `${v}&quot;` : "—"}</span>
                  </div>
                );
              })}
            </div>
            {newest.values && Object.keys(newest.values).length === 0 && (
              <p className="text-sm text-neutral-400">No values recorded in this set.</p>
            )}
          </div>
        ) : (
          <p className="text-neutral-500">No measurements yet. Tap + Measure to record the first set.</p>
        )}

        {sets.length > 1 && (
          <details className="mt-3 rounded-lg border border-neutral-200 bg-white p-4">
            <summary className="text-sm text-neutral-600 cursor-pointer">
              Past sets ({sets.length - 1})
            </summary>
            <ul className="mt-2 space-y-2">
              {sets.slice(1).map((s) => (
                <li key={s.id} className="text-sm border-b border-neutral-100 pb-2">
                  <p className="text-neutral-500 mb-1">{s.taken_at}</p>
                  <div className="flex flex-wrap gap-x-4 gap-y-1">
                    {MEASUREMENTS.filter(({ key }) => s.values?.[key] != null).map(({ key, label }) => (
                      <span key={key}>
                        {label} <span className="font-medium tabular-nums">{s.values[key]}&quot;</span>
                      </span>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>
    </div>
  );
}
