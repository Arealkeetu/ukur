"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";
import type { Customer } from "@/lib/types";

export default function CustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  async function fetchCustomers() {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    const { data, error } = await supabase
      .from("customers")
      .select("*")
      .order("name");
    if (error) setError(error.message);
    else setCustomers((data as Customer[]) ?? []);
    setLoading(false);
  }

  useEffect(() => {
    void (async () => {
      await fetchCustomers();
    })();
  }, []);

  async function addCustomer(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    setError(null);
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setError("Supabase is not configured. Add keys to .env.local.");
      setSaving(false);
      return;
    }
    const { error } = await supabase.from("customers").insert({
      name: name.trim(),
      phone: phone.trim() || null,
      notes: notes.trim() || null,
    });
    setSaving(false);
    if (error) {
      setError(error.message);
      return;
    }
    setName("");
    setPhone("");
    setNotes("");
    setShowForm(false);
    void fetchCustomers();
  }

  if (!isSupabaseConfigured) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <h1 className="text-2xl font-semibold mb-3">Customers</h1>
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          Supabase is not configured yet. Ask for the project keys and put them in
          <code className="mx-1 rounded bg-amber-100 px-1 py-0.5">.env.local</code>
          as <code className="rounded bg-amber-100 px-1 py-0.5">NEXT_PUBLIC_SUPABASE_URL</code> and
          <code className="rounded bg-amber-100 px-1 py-0.5">NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code>,
          then run the SQL in <code className="rounded bg-amber-100 px-1 py-0.5">supabase/schema.sql</code>.
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-semibold">Customers</h1>
        <button
          onClick={() => setShowForm((v) => !v)}
          className="rounded-full bg-neutral-900 text-white px-4 py-2 text-sm font-medium hover:bg-neutral-700"
        >
          {showForm ? "Close" : "+ Add"}
        </button>
      </div>

      {showForm && (
        <form onSubmit={addCustomer} className="mb-6 rounded-lg border border-neutral-200 bg-white p-4 space-y-3">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Name"
            required
            className="w-full rounded-md border border-neutral-300 px-3 py-2 text-base"
          />
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="WhatsApp number (e.g. 60123456789)"
            inputMode="tel"
            className="w-full rounded-md border border-neutral-300 px-3 py-2 text-base"
          />
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Notes (optional)"
            rows={2}
            className="w-full rounded-md border border-neutral-300 px-3 py-2 text-base"
          />
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-md bg-neutral-900 text-white py-2.5 text-base font-medium disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save customer"}
          </button>
        </form>
      )}

      {loading ? (
        <p className="text-neutral-500">Loading…</p>
      ) : customers.length === 0 ? (
        <p className="text-neutral-500">No customers yet. Tap + Add to create one.</p>
      ) : (
        <ul className="divide-y divide-neutral-200 rounded-lg border border-neutral-200 bg-white">
          {customers.map((c) => (
            <li key={c.id} className="px-4 py-3 flex items-center justify-between gap-3">
              <Link href={`/customers/${c.id}`} className="min-w-0 flex-1">
                <p className="font-medium truncate">{c.name}</p>
                {c.phone && <p className="text-sm text-neutral-500">{c.phone}</p>}
                {c.notes && <p className="text-sm text-neutral-400 truncate">{c.notes}</p>}
              </Link>
              {c.phone && (
                <a
                  href={`https://wa.me/${c.phone.replace(/\D/g, "")}`}
                  target="_blank"
                  rel="noreferrer"
                  className="shrink-0 rounded-full bg-green-600 text-white px-3 py-1.5 text-sm font-medium"
                >
                  Chat
                </a>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
