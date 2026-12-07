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
      <div className="mx-auto max-w-3xl px-4 py-5">
        <h1 className="text-[28px] leading-tight font-extrabold tracking-tight">Customers</h1>
        <div className="tape w-40 mt-2" aria-hidden="true" />
        <p className="text-sm text-late bg-late-soft border border-line rounded-2xl p-4 mt-4">
          Supabase is not configured yet. Ask for the project keys and put them in
          <code>.env.local</code> as <code>NEXT_PUBLIC_SUPABASE_URL</code> and
          <code>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code>,
          then run the SQL in <code>supabase/schema.sql</code>.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-5">
      <h1 className="text-[28px] leading-tight font-extrabold tracking-tight">Customers</h1>
      <div className="tape w-40 mt-2" aria-hidden="true" />

      {showForm && (
        <form onSubmit={addCustomer} className="mt-5 bg-card border border-line rounded-2xl p-4 space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="c-name" className="block text-[13px] font-medium text-muted">Name</label>
            <input
              id="c-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Name"
              required
              className="h-[52px] w-full rounded-xl border-[1.5px] border-line px-4 text-lg font-medium focus:border-plum outline-none focus-visible:ring-2 focus-visible:ring-plum/30"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="c-phone" className="block text-[13px] font-medium text-muted">WhatsApp number</label>
            <input
              id="c-phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="e.g. 60123456789"
              inputMode="tel"
              className="h-[52px] w-full rounded-xl border-[1.5px] border-line px-4 text-lg font-medium focus:border-plum outline-none focus-visible:ring-2 focus-visible:ring-plum/30"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="c-notes" className="block text-[13px] font-medium text-muted">Notes (optional)</label>
            <textarea
              id="c-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Notes"
              rows={2}
              className="w-full rounded-xl border-[1.5px] border-line px-4 py-3 text-base font-medium focus:border-plum outline-none focus-visible:ring-2 focus-visible:ring-plum/30"
            />
          </div>
          {error && <p className="text-[13px] text-rush">{error}</p>}
          <button
            type="submit"
            disabled={saving}
            className="h-[52px] w-full rounded-[14px] bg-plum text-white text-base font-semibold hover:bg-plum-dark disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save customer"}
          </button>
        </form>
      )}

      {loading ? (
        <p className="text-muted mt-5">Loading…</p>
      ) : customers.length === 0 && !showForm ? (
        <div className="bg-card border border-line rounded-2xl p-4 mt-5">
          <p className="text-sm font-semibold">No customers yet.</p>
          <p className="text-[13px] font-medium text-muted mt-1">Tap Add customer to create the first one.</p>
        </div>
      ) : (
        <ul className="divide-y divide-line bg-card border border-line rounded-2xl mt-5">
          {customers.map((c) => (
            <li key={c.id} className="px-4 py-3.5 flex items-center justify-between gap-3">
              <Link href={`/customers/${c.id}`} className="min-w-0 flex-1 flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="font-medium truncate">{c.name}</p>
                  {c.phone && <p className="text-sm text-muted tabular-nums">{c.phone}</p>}
                  {c.notes && <p className="text-sm text-muted truncate">{c.notes}</p>}
                </div>
                <span className="shrink-0 text-muted text-lg" aria-hidden="true">›</span>
              </Link>
              {c.phone && (
                <a
                  href={`https://wa.me/${c.phone.replace(/\D/g, "")}`}
                  target="_blank"
                  rel="noreferrer"
                  className="shrink-0 h-11 px-4 rounded-full bg-whatsapp text-white text-sm font-semibold flex items-center"
                >
                  Chat
                </a>
              )}
            </li>
          ))}
        </ul>
      )}

      <button
        onClick={() => setShowForm((v) => !v)}
        className={`h-[52px] w-full rounded-[14px] text-base font-semibold mt-6 ${
          showForm
            ? "border border-line-strong bg-card text-ink"
            : "bg-plum text-white hover:bg-plum-dark"
        }`}
      >
        {showForm ? "Close" : "Add customer"}
      </button>
    </div>
  );
}
