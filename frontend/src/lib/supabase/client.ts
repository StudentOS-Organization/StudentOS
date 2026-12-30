import { createBrowserClient } from "@supabase/ssr";

import { getSupabaseConfig } from "@/lib/supabase/config";

/**
 * Create a Supabase client for Client Components (browser).
 *
 * `@supabase/ssr` persists sessions in cookies rather than localStorage so
 * server-rendered requests can read and refresh them consistently.
 */
export function createClient() {
  const { url, publishableKey } = getSupabaseConfig();
  return createBrowserClient(url, publishableKey);
}
