"use client";

import { useState } from "react";
import { getSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";

const DEMO_EMAIL = process.env.NEXT_PUBLIC_DEMO_EMAIL ?? "";
const DEMO_PASSWORD = process.env.NEXT_PUBLIC_DEMO_PASSWORD ?? "";
const HAS_DEMO = DEMO_EMAIL !== "" && DEMO_PASSWORD !== "";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"signin" | "demo" | null>(null);

  async function signIn(email: string, password: string, kind: "signin" | "demo") {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setError("Supabase is not configured. Add the keys to .env.local.");
      return;
    }
    setBusy(kind);
    setError(null);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setBusy(null);
      setError(error.message);
      return;
    }
    // Full page load: the client router would reuse its cached signed-out
    // redirect and keep us on /login.
    window.location.assign("/today");
  }

  if (!isSupabaseConfigured) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-5">
        <h1 className="text-[28px] leading-tight font-extrabold tracking-tight">Ukur</h1>
        <div className="tape w-40 mt-2 mb-6" aria-hidden="true" />
        <p className="text-sm text-late bg-late-soft border border-line rounded-2xl p-4">
          Supabase is not configured. Add the keys to <code>.env.local</code>.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-5">
      <h1 className="text-[28px] leading-tight font-extrabold tracking-tight text-plum">Ukur</h1>
      <div className="tape w-40 mt-2" aria-hidden="true" />
      <p className="text-[13px] font-medium text-muted mt-4 mb-6">FADS Studio boutique manager</p>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void signIn(email, password, "signin");
        }}
        className="bg-card border border-line rounded-2xl p-4 space-y-4"
      >
        <div className="space-y-1.5">
          <label htmlFor="email" className="block text-[13px] font-medium text-muted">
            Email
          </label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email"
            autoComplete="email"
            required
            className="h-[52px] w-full rounded-xl border-[1.5px] border-line px-4 text-lg font-medium focus:border-plum outline-none focus-visible:ring-2 focus-visible:ring-plum/30"
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="password" className="block text-[13px] font-medium text-muted">
            Password
          </label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password"
            autoComplete="current-password"
            required
            className="h-[52px] w-full rounded-xl border-[1.5px] border-line px-4 text-lg font-medium focus:border-plum outline-none focus-visible:ring-2 focus-visible:ring-plum/30"
          />
        </div>
        {error && <p className="text-[13px] text-rush">{error}</p>}
        <button
          type="submit"
          disabled={busy !== null}
          className="h-[52px] w-full rounded-[14px] bg-plum text-white text-base font-semibold hover:bg-plum-dark disabled:opacity-50"
        >
          {busy === "signin" ? "Signing in…" : "Sign in"}
        </button>
      </form>

      {HAS_DEMO && (
        <button
          onClick={() => void signIn(DEMO_EMAIL, DEMO_PASSWORD, "demo")}
          disabled={busy !== null}
          className="mt-4 h-11 w-full rounded-full border border-line-strong bg-card text-ink text-sm font-semibold disabled:opacity-50"
        >
          {busy === "demo" ? "Opening the demo…" : "Try the demo"}
        </button>
      )}
    </div>
  );
}
