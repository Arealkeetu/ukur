import { createBrowserClient } from "@supabase/ssr";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

let _client: ReturnType<typeof createBrowserClient> | null = null;

// Browser client: one instance, created lazily so the app renders before env is read.
export function getSupabaseBrowserClient() {
  if (!supabaseUrl || !supabaseKey) return null;
  if (!_client) {
    _client = createBrowserClient(supabaseUrl, supabaseKey);
  }
  return _client;
}

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseKey);
