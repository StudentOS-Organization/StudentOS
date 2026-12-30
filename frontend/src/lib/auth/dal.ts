import { redirect } from "next/navigation";
import { cache } from "react";

import { classifyProfileAccess, type AccessCheckResult } from "@/lib/auth/validation";
import { getSupabaseConfigOrNull } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

/**
 * Server-side Data Access Layer (DAL) for verifying the caller's identity and
 * authoritative account access status from `public.get_my_access_status()`.
 *
 * - Always calls `supabase.auth.getUser()` (never trusts client session or metadata).
 * - Uses the user's cookie-backed session only (never a service-role/secret key).
 * - Memoized per React render pass via `cache()`.
 */
export const getVerifiedAccess = cache(async (): Promise<AccessCheckResult> => {
  if (!getSupabaseConfigOrNull()) {
    return { state: "unconfigured" };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return { state: "unauthenticated" };
  }

  if (!user.email_confirmed_at) {
    return { state: "email_unconfirmed" };
  }

  const { data: rpcData, error: rpcError } = await supabase.rpc("get_my_access_status");
  if (rpcError) {
    return { state: "error" };
  }

  return classifyProfileAccess(user.id, rpcData);
});

export type AdminAccessResult =
  | { ok: true; userId: string; role: "admin"; status: "active" }
  | { ok: false; state: "forbidden" };

/**
 * Server-side guard requiring a verified, email-confirmed, active Administrator.
 *
 * - Redirects unauthenticated visitors to `/login?next=/dashboard/admin`.
 * - Returns `{ ok: false, state: "forbidden" }` for non-active or non-admin users.
 * - Never trusts client-provided roles or navigation state.
 */
export const requireActiveAdmin = cache(async (): Promise<AdminAccessResult> => {
  const access = await getVerifiedAccess();

  if (access.state === "unauthenticated") {
    redirect("/login?next=/dashboard/admin");
  }

  if (access.state !== "active" || access.role !== "admin") {
    return { ok: false, state: "forbidden" };
  }

  return { ok: true, userId: access.userId, role: "admin", status: "active" };
});
