/**
 * Pure runtime parsers and validation guards for the FastAPI Admin API contract.
 * Matches `backend/app/api/admin.py` schemas verbatim.
 */

import {
  isAdminAccountStatus,
  isAdminRole,
  isSelfTarget,
  isValidUuid,
  mapAdminApiErrorCode,
  type AccountListResponse,
  type AccountMutationResult,
  type AccountSummary,
  type AdminAccountStatus,
  type AdminActionResult,
  type AdminRole,
  type AssignDepartmentHeadResult,
  type DepartmentHeadInfo,
  type DepartmentOverviewItem,
  type DepartmentOverviewListResponse,
  type DepartmentSummary,
} from "@/lib/admin/types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isNullableString(value: unknown): value is string | null {
  return value === null || value === undefined || typeof value === "string";
}

function isNullableUuid(value: unknown): value is string | null {
  return value === null || value === undefined || (typeof value === "string" && isValidUuid(value));
}

export function failAdminResult<T = never>(code: string): AdminActionResult<T> {
  return {
    ok: false,
    code,
    message: mapAdminApiErrorCode(code),
  };
}

/** Extract only the safe `detail.code` string from a FastAPI error body. */
export function extractBackendErrorCode(body: unknown, httpStatus: number): string {
  if (isRecord(body) && isRecord(body.detail) && typeof body.detail.code === "string") {
    return body.detail.code;
  }
  if (httpStatus === 401) return "invalid_token";
  if (httpStatus === 403) return "forbidden";
  if (httpStatus === 404) return "account_not_found";
  if (httpStatus === 409) return "conflict";
  if (httpStatus === 400 || httpStatus === 422) return "invalid_request";
  return "upstream_unavailable";
}

export function parseAccountSummary(value: unknown): AccountSummary | null {
  if (!isRecord(value)) return null;
  const {
    user_id,
    full_name,
    email,
    role,
    status,
    department_id,
    department_code,
    department_name,
    created_at,
    updated_at,
  } = value;

  if (typeof user_id !== "string" || !isValidUuid(user_id)) return null;
  if (!isNullableString(full_name) || !isNullableString(email)) return null;
  if (typeof role !== "string" || !isAdminRole(role)) return null;
  if (typeof status !== "string" || !isAdminAccountStatus(status)) return null;
  if (!isNullableUuid(department_id)) return null;
  if (!isNullableString(department_code) || !isNullableString(department_name)) return null;
  if (typeof created_at !== "string" || typeof updated_at !== "string") return null;

  return {
    user_id,
    full_name: full_name ?? null,
    email: email ?? null,
    role,
    status,
    department_id: department_id ?? null,
    department_code: department_code ?? null,
    department_name: department_name ?? null,
    created_at,
    updated_at,
  };
}

export function parseAccountListResponse(value: unknown): AccountListResponse | null {
  if (!isRecord(value)) return null;
  const { items, total_count, limit, offset } = value;
  if (!Array.isArray(items)) return null;
  if (typeof total_count !== "number" || !Number.isInteger(total_count) || total_count < 0) {
    return null;
  }
  if (typeof limit !== "number" || !Number.isInteger(limit) || limit < 1) return null;
  if (typeof offset !== "number" || !Number.isInteger(offset) || offset < 0) return null;

  const parsedItems: AccountSummary[] = [];
  for (const row of items) {
    const parsed = parseAccountSummary(row);
    if (!parsed) return null;
    parsedItems.push(parsed);
  }

  return { items: parsedItems, total_count, limit, offset };
}

export function parseDepartmentSummary(value: unknown): DepartmentSummary | null {
  if (!isRecord(value)) return null;
  const { department_id, code, name, is_active } = value;
  if (typeof department_id !== "string" || !isValidUuid(department_id)) return null;
  if (typeof code !== "string" || typeof name !== "string" || typeof is_active !== "boolean") {
    return null;
  }
  return { department_id, code, name, is_active };
}

export function parseDepartmentListResponse(value: unknown): DepartmentSummary[] | null {
  if (!isRecord(value) || !Array.isArray(value.items)) return null;
  const parsedItems: DepartmentSummary[] = [];
  for (const row of value.items) {
    const parsed = parseDepartmentSummary(row);
    if (!parsed) return null;
    parsedItems.push(parsed);
  }
  return parsedItems;
}

export function parseDepartmentHeadInfo(value: unknown): DepartmentHeadInfo | null {
  if (!isRecord(value)) return null;
  const { user_id, full_name, email, slot, assigned_at } = value;
  if (typeof user_id !== "string" || !isValidUuid(user_id)) return null;
  if (!isNullableString(full_name) || !isNullableString(email)) return null;
  if (slot !== 1 && slot !== 2) return null;
  if (typeof assigned_at !== "string" || !assigned_at.trim()) return null;

  return {
    user_id,
    full_name: full_name ?? null,
    email: email ?? null,
    slot,
    assigned_at,
  };
}

export function parseDepartmentOverviewItem(value: unknown): DepartmentOverviewItem | null {
  if (!isRecord(value)) return null;
  const {
    department_id,
    code,
    name,
    is_active,
    max_heads,
    occupied_slots,
    available_slots,
    heads,
  } = value;

  if (typeof department_id !== "string" || !isValidUuid(department_id)) return null;
  if (typeof code !== "string" || typeof name !== "string" || typeof is_active !== "boolean") {
    return null;
  }
  if (typeof max_heads !== "number" || !Number.isInteger(max_heads) || max_heads !== 2) {
    return null;
  }
  if (typeof occupied_slots !== "number" || !Number.isInteger(occupied_slots) || occupied_slots < 0) {
    return null;
  }
  if (typeof available_slots !== "number" || !Number.isInteger(available_slots) || available_slots < 0) {
    return null;
  }
  if (!Array.isArray(heads)) return null;

  const parsedHeads: DepartmentHeadInfo[] = [];
  const seenUserIds = new Set<string>();
  const seenSlots = new Set<1 | 2>();
  for (const head of heads) {
    const parsedHead = parseDepartmentHeadInfo(head);
    if (!parsedHead) return null;
    const normalizedUserId = parsedHead.user_id.toLowerCase();
    if (seenUserIds.has(normalizedUserId) || seenSlots.has(parsedHead.slot)) {
      return null;
    }
    seenUserIds.add(normalizedUserId);
    seenSlots.add(parsedHead.slot);
    parsedHeads.push(parsedHead);
  }

  if (occupied_slots !== parsedHeads.length) return null;
  if (occupied_slots + available_slots !== max_heads) return null;

  return {
    department_id,
    code,
    name,
    is_active,
    max_heads,
    occupied_slots,
    available_slots,
    heads: parsedHeads,
  };
}

export function parseDepartmentOverviewListResponse(
  value: unknown,
): DepartmentOverviewListResponse | null {
  if (!isRecord(value) || !Array.isArray(value.items)) return null;
  const parsedItems: DepartmentOverviewItem[] = [];
  for (const row of value.items) {
    const parsed = parseDepartmentOverviewItem(row);
    if (!parsed) return null;
    parsedItems.push(parsed);
  }
  return { items: parsedItems };
}

export function validateDepartmentStatusMutationInput(
  departmentId: string,
  isActive: unknown,
): AdminActionResult<{ departmentId: string; isActive: boolean }> {
  if (!isValidUuid(departmentId) || typeof isActive !== "boolean") {
    return failAdminResult("invalid_department_status");
  }
  return { ok: true, data: { departmentId: departmentId.trim(), isActive } };
}

export function parseAccountMutationResult(value: unknown): AccountMutationResult | null {
  if (!isRecord(value)) return null;
  const { user_id, role, status } = value;
  if (typeof user_id !== "string" || !isValidUuid(user_id)) return null;
  if (typeof role !== "string" || !isAdminRole(role)) return null;
  if (typeof status !== "string" || !isAdminAccountStatus(status)) return null;
  return { user_id, role, status };
}

export function parseAssignDepartmentHeadResult(value: unknown): AssignDepartmentHeadResult | null {
  const base = parseAccountMutationResult(value);
  if (!base || !isRecord(value)) return null;
  if (!isNullableUuid(value.department_id)) return null;
  return { ...base, department_id: value.department_id ?? null };
}

export function validateTargetUser(
  targetUserId: string,
  currentAdminUserId: string,
): AdminActionResult<string> {
  if (!isValidUuid(targetUserId)) {
    return failAdminResult("invalid_request");
  }
  if (isSelfTarget(targetUserId, currentAdminUserId)) {
    return failAdminResult("self_modification_forbidden");
  }
  return { ok: true, data: targetUserId.trim() };
}

export function validateStatusMutationInput(
  targetUserId: string,
  status: string,
  currentAdminUserId: string,
): AdminActionResult<{ targetUserId: string; status: AdminAccountStatus }> {
  const target = validateTargetUser(targetUserId, currentAdminUserId);
  if (!target.ok) return target;
  if (!isAdminAccountStatus(status)) {
    return failAdminResult("invalid_request");
  }
  return { ok: true, data: { targetUserId: target.data, status } };
}

export function validateRoleMutationInput(
  targetUserId: string,
  role: string,
  currentAdminUserId: string,
): AdminActionResult<{ targetUserId: string; role: AdminRole }> {
  const target = validateTargetUser(targetUserId, currentAdminUserId);
  if (!target.ok) return target;
  if (!isAdminRole(role)) {
    return failAdminResult("invalid_request");
  }
  return { ok: true, data: { targetUserId: target.data, role } };
}

export function validateAssignHeadMutationInput(
  targetUserId: string,
  departmentId: string,
  currentAdminUserId: string,
): AdminActionResult<{ targetUserId: string; departmentId: string }> {
  const target = validateTargetUser(targetUserId, currentAdminUserId);
  if (!target.ok) return target;
  if (!isValidUuid(departmentId)) {
    return failAdminResult("invalid_request");
  }
  return { ok: true, data: { targetUserId: target.data, departmentId: departmentId.trim() } };
}

/**
 * Shared execution wrapper for Admin Server Actions so authorization,
 * revalidation, and error handling stay identical and unit-testable.
 */
export async function executeAdminMutation<T>(deps: {
  requireAdmin: () => Promise<
    { ok: true; userId: string } | { ok: false; state: "forbidden" }
  >;
  validate: (adminUserId: string) => AdminActionResult<unknown>;
  call: () => Promise<AdminActionResult<T>>;
  revalidate: () => void;
}): Promise<AdminActionResult<T>> {
  const admin = await deps.requireAdmin();
  if (!admin.ok) {
    return failAdminResult("admin_required");
  }

  const valid = deps.validate(admin.userId);
  if (!valid.ok) {
    return valid;
  }

  const result = await deps.call();
  if (result.ok) {
    deps.revalidate();
  }
  return result;
}
