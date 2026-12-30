import type { NextRequest } from "next/server";

import { updateSession } from "@/lib/supabase/proxy";

/**
 * Next.js 16 Proxy entry point (replaces the deprecated `middleware.ts`).
 *
 * Phase 2B.2.1 scope: refreshes Supabase Auth cookies only. Route protection
 * and authorization checks are deferred to Phase 2B.2.2 and must live in both
 * the server-side DAL and the FastAPI backend.
 */
export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - common static image/font/asset extensions
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
