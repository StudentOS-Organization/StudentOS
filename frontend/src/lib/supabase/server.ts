import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

import { getSupabaseConfig } from "@/lib/supabase/config";

/**
 * Create a per-request Supabase client for Server Components, Server Functions,
 * and Route Handlers using Next.js 16's async `cookies()` API.
 *
 * Never share a single server client across requests.
 */
export async function createClient() {
  const { url, publishableKey } = getSupabaseConfig();
  const cookieStore = await cookies();

  return createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // `setAll` throws when called from a Server Component render.
          // Session cookie refreshes are handled by `src/proxy.ts`.
        }
      },
    },
  });
}
