/**
 * Shared public Supabase configuration helper.
 *
 * Uses literal `process.env.NEXT_PUBLIC_*` reads so Next.js can inline them
 * safely for the browser bundle. Never read secret or service-role keys here.
 */

export type SupabasePublicConfig = {
  url: string;
  publishableKey: string;
};

/** Typed error thrown when public Supabase configuration is missing or invalid. */
export class SupabaseConfigError extends Error {
  constructor() {
    super(
      "Supabase public configuration is missing or invalid. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in frontend/.env.local.",
    );
    this.name = "SupabaseConfigError";
  }
}

function normalizeAndValidateUrl(rawUrl: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return null;
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return null;
  }
  if (parsed.username || parsed.password || parsed.search || parsed.hash) {
    return null;
  }
  if (process.env.NODE_ENV === "production" && parsed.protocol !== "https:") {
    return null;
  }

  return rawUrl.replace(/\/+$/, "");
}

/** Return validated public config, or null when not yet configured. */
export function getSupabaseConfigOrNull(): SupabasePublicConfig | null {
  const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ?? "";

  if (!rawUrl || !publishableKey) {
    return null;
  }

  const url = normalizeAndValidateUrl(rawUrl);
  if (!url) {
    return null;
  }

  return { url, publishableKey };
}

/** Return validated public config, throwing a safe error if missing or invalid. */
export function getSupabaseConfig(): SupabasePublicConfig {
  const config = getSupabaseConfigOrNull();
  if (!config) {
    throw new SupabaseConfigError();
  }
  return config;
}
