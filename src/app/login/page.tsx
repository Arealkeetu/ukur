"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { getSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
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
    setBusy(null);
    if (error) {
      setError(error.message);
      return;
    }
    router.replace("/today");
    router.refresh();
  }

  if (!isSupabaseConfigured) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <h1 className="text-2xl font-semibold mb-3">Ukur</h1>
        <p className="text-sm text-amber-900 bg-amber-50 border border-amber-300 rounded-lg p-4">
          Supabase is not configured. Add the keys to <code>.env.local</code>.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-2xl font-semibold mb-1">Ukur</h1>
      <p className="text-sm text-neutral-500 mb-6">FADS Studio boutique manager</p>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void signIn(email, password, "signin");
        }}
        className="rounded-lg border border-neutral-200 bg-white p-4 space-y-3"
      >
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email"
          autoComplete="email"
          required
          className="w-full rounded-md border border-neutral-300 px-3 py-3 text-base"
        />
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password"
          autoComplete="current-password"
          required
          className="w-full rounded-md border border-neutral-300 px-3 py-3 text-base"
        />
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button
          type="submit"
          disabled={busy !== null}
          className="w-full rounded-md bg-neutral-900 text-white py-3 text-base font-medium disabled:opacity-50"
        >
          {busy === "signin" ? "Signing in…" : "Sign in"}
        </button>
      </form>

      <button
        onClick={() =>
          void signIn(
            process.env.NEXT_PUBLIC_DEMO_EMAIL ?? "",
            process.env.NEXT_PUBLIC_DEMO_PASSWORD ?? "",
            "demo"
          )
        }
        disabled={busy !== null}
        className="mt-4 w-full rounded-md bg-green-600 text-white py-3.5 text-base font-semibold disabled:opacity-50"
      >
        {busy === "demo" ? "Opening the demo…" : "Try the demo"}
      </button>
    </div>
  );
}
