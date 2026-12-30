import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";

import { sanitizeNextPath } from "@/lib/auth/validation";
import { getSupabaseConfigOrNull } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

const ALLOWED_OTP_TYPES: ReadonlySet<string> = new Set([
  "recovery",
  "signup",
  "email",
  "invite",
  "email_change",
]);

/**
 * Supabase Auth callback Route Handler.
 *
 * Exchanges a PKCE `code` (or verifies a `token_hash` + `type`) into a
 * cookie-backed session on the server, then redirects to a sanitized
 * same-origin relative path.
 *
 * Never logs recovery codes, token hashes, access tokens, or upstream errors.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;

  if (!getSupabaseConfigOrNull()) {
    return NextResponse.redirect(new URL("/login?error=missing_config", origin));
  }

  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const typeParam = searchParams.get("type");
  const fallbackNext = typeParam === "recovery" ? "/reset-password" : "/dashboard";
  const nextPath = sanitizeNextPath(searchParams.get("next"), fallbackNext);

  function buildSafeRedirectUrl(path: string): URL {
    try {
      const target = new URL(path, origin);
      if (target.origin === origin) {
        return target;
      }
    } catch {
      // Fall back to the fixed internal route below.
    }
    return new URL(fallbackNext, origin);
  }

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(buildSafeRedirectUrl(nextPath));
    }
    return NextResponse.redirect(new URL("/login?error=auth_callback_failed", origin));
  }

  if (tokenHash && typeParam && ALLOWED_OTP_TYPES.has(typeParam)) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({
      type: typeParam as EmailOtpType,
      token_hash: tokenHash,
    });
    if (!error) {
      return NextResponse.redirect(buildSafeRedirectUrl(nextPath));
    }
    return NextResponse.redirect(new URL("/login?error=auth_callback_failed", origin));
  }

  return NextResponse.redirect(new URL("/login?error=auth_callback_failed", origin));
}
