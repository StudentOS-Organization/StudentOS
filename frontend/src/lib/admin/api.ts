/**
 * Server-only client for the FastAPI Admin API.
 *
 * NOTE: Importing `@/lib/supabase/server` pulls in `next/headers`, which Next.js
 * enforces as a compile-time server-only boundary (the standalone `server-only`
 * npm package is not installed in this project).
 *
 * Security guarantees:
 * - Verifies the user via `supabase.auth.getUser()` before reading session token.
 * - Keeps the Bearer JWT strictly inside server execution; never returns or logs it.
 * - Always uses `cache: "no-store"`.
 * - Maps HTTP and validation failures to safe static error codes/messages.
 * - Never uses a service-role or secret key.
 */

import {
  extractBackendErrorCode,
  failAdminResult,
  parseAccountListResponse,
  parseAccountMutationResult,
  parseAssignDepartmentHeadResult,
  parseDepartmentListResponse,
  parseDepartmentOverviewListResponse,
  parseDepartmentSummary,
} from "@/lib/admin/response-parsers";
import type {
  AccountListResponse,
  AccountMutationResult,
  AdminAccountStatus,
  AdminActionResult,
  AdminRole,
  AssignDepartmentHeadResult,
  DepartmentOverviewListResponse,
  DepartmentSummary,
} from "@/lib/admin/types";
import { API_BASE_URL } from "@/lib/env";
import { getSupabaseConfigOrNull } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

const REQUEST_TIMEOUT_MS = 10_000;

async function getServerAccessToken(): Promise<AdminActionResult<string>> {
  if (!getSupabaseConfigOrNull()) {
    return failAdminResult("upstream_unavailable");
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return failAdminResult("invalid_token");
  }

  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  const token = session?.access_token;
  if (sessionError || !token) {
    return failAdminResult("invalid_token");
  }

  return { ok: true, data: token };
}

async function requestAdminApi<T>(
  path: string,
  options: { method: "GET" | "PATCH" | "PUT" | "DELETE"; body?: Record<string, unknown> },
  parse: (payload: unknown) => T | null,
): Promise<AdminActionResult<T>> {
  const tokenResult = await getServerAccessToken();
  if (!tokenResult.ok) {
    return tokenResult;
  }

  let accessToken: string | null = tokenResult.data;
  const headers: Record<string, string> = {
    Authorization: `Bearer ${accessToken}`,
    Accept: "application/json",
  };
  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      method: options.method,
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    accessToken = null;

    const contentType = response.headers.get("content-type") ?? "";
    let jsonBody: unknown = null;
    if (contentType.includes("application/json")) {
      try {
        jsonBody = await response.json();
      } catch {
        return failAdminResult("upstream_unavailable");
      }
    }

    if (!response.ok) {
      return failAdminResult(extractBackendErrorCode(jsonBody, response.status));
    }

    const parsed = parse(jsonBody);
    if (parsed === null) {
      return failAdminResult("upstream_unavailable");
    }

    return { ok: true, data: parsed };
  } catch {
    accessToken = null;
    return failAdminResult("upstream_unavailable");
  } finally {
    accessToken = null;
  }
}

export async function listAdminAccounts(params?: {
  status?: AdminAccountStatus;
  limit?: number;
  offset?: number;
}): Promise<AdminActionResult<AccountListResponse>> {
  const query = new URLSearchParams();
  if (params?.status) {
    query.set("status", params.status);
  }
  if (params?.limit !== undefined) {
    query.set("limit", String(params.limit));
  }
  if (params?.offset !== undefined) {
    query.set("offset", String(params.offset));
  }

  const suffix = query.toString();
  const path = suffix ? `/api/v1/admin/accounts?${suffix}` : "/api/v1/admin/accounts";
  return requestAdminApi(path, { method: "GET" }, parseAccountListResponse);
}

export async function listAdminDepartments(params?: {
  includeInactive?: boolean;
}): Promise<AdminActionResult<DepartmentSummary[]>> {
  const includeInactive = params?.includeInactive ? "true" : "false";
  return requestAdminApi(
    `/api/v1/admin/departments?include_inactive=${includeInactive}`,
    { method: "GET" },
    parseDepartmentListResponse,
  );
}

export async function listAdminDepartmentsOverview(params?: {
  includeInactive?: boolean;
}): Promise<AdminActionResult<DepartmentOverviewListResponse>> {
  const includeInactive = params?.includeInactive === false ? "false" : "true";
  return requestAdminApi(
    `/api/v1/admin/departments/overview?include_inactive=${includeInactive}`,
    { method: "GET" },
    parseDepartmentOverviewListResponse,
  );
}

export async function setAdminDepartmentStatus(
  departmentId: string,
  isActive: boolean,
): Promise<AdminActionResult<DepartmentSummary>> {
  return requestAdminApi(
    `/api/v1/admin/departments/${encodeURIComponent(departmentId)}/status`,
    { method: "PATCH", body: { is_active: isActive } },
    parseDepartmentSummary,
  );
}

export async function setAdminAccountStatus(
  targetUserId: string,
  status: AdminAccountStatus,
): Promise<AdminActionResult<AccountMutationResult>> {
  return requestAdminApi(
    `/api/v1/admin/accounts/${encodeURIComponent(targetUserId)}/status`,
    { method: "PATCH", body: { status } },
    parseAccountMutationResult,
  );
}

export async function setAdminAccountRole(
  targetUserId: string,
  role: AdminRole,
): Promise<AdminActionResult<AccountMutationResult>> {
  return requestAdminApi(
    `/api/v1/admin/accounts/${encodeURIComponent(targetUserId)}/role`,
    { method: "PATCH", body: { role } },
    parseAccountMutationResult,
  );
}

export async function assignAdminDepartmentHead(
  targetUserId: string,
  departmentId: string,
): Promise<AdminActionResult<AssignDepartmentHeadResult>> {
  return requestAdminApi(
    `/api/v1/admin/accounts/${encodeURIComponent(targetUserId)}/department-head`,
    { method: "PUT", body: { department_id: departmentId } },
    parseAssignDepartmentHeadResult,
  );
}

export async function removeAdminDepartmentHead(
  targetUserId: string,
): Promise<AdminActionResult<AccountMutationResult>> {
  return requestAdminApi(
    `/api/v1/admin/accounts/${encodeURIComponent(targetUserId)}/department-head`,
    { method: "DELETE" },
    parseAccountMutationResult,
  );
}
