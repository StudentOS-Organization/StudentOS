/**
 * Types and pure helpers for Phase 2B.3.5 Admin Account Management.
 * Kept free of Node/Next/browser imports so it is safely reusable and unit-testable.
 */

export type AdminRole = "student" | "department_head" | "admin";
export type AdminAccountStatus = "pending" | "active" | "rejected" | "suspended";

export const ADMIN_ROLE_OPTIONS: ReadonlyArray<AdminRole> = [
  "student",
  "department_head",
  "admin",
];

export const ADMIN_STATUS_OPTIONS: ReadonlyArray<AdminAccountStatus> = [
  "pending",
  "active",
  "rejected",
  "suspended",
];

export const DEFAULT_ADMIN_PAGE_SIZE = 20;
export const MAX_ADMIN_PAGE_SIZE = 200;

export type AccountSummary = {
  user_id: string;
  full_name: string | null;
  email: string | null;
  role: AdminRole;
  status: AdminAccountStatus;
  department_id: string | null;
  department_code: string | null;
  department_name: string | null;
  created_at: string;
  updated_at: string;
};

export type DepartmentSummary = {
  department_id: string;
  code: string;
  name: string;
  is_active: boolean;
};

export type DepartmentHeadInfo = {
  user_id: string;
  full_name: string | null;
  email: string | null;
  slot: 1 | 2;
  assigned_at: string;
};

export type DepartmentOverviewItem = {
  department_id: string;
  code: string;
  name: string;
  is_active: boolean;
  max_heads: number;
  occupied_slots: number;
  available_slots: number;
  heads: DepartmentHeadInfo[];
};

export type DepartmentOverviewListResponse = {
  items: DepartmentOverviewItem[];
};

export type AccountListResponse = {
  items: AccountSummary[];
  total_count: number;
  limit: number;
  offset: number;
};

export type AccountMutationResult = {
  user_id: string;
  role: AdminRole;
  status: AdminAccountStatus;
};

export type AssignDepartmentHeadResult = AccountMutationResult & {
  department_id: string | null;
};

export type AdminActionResult<T = unknown> =
  | { ok: true; data: T }
  | { ok: false; code: string; message: string };

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ROLE_LABELS: Record<AdminRole, string> = {
  student: "Student",
  department_head: "Department Head",
  admin: "Admin",
};

const STATUS_LABELS: Record<AdminAccountStatus, string> = {
  pending: "Pending",
  active: "Active",
  rejected: "Rejected",
  suspended: "Suspended",
};

export function isValidUuid(value: string | null | undefined): boolean {
  if (!value || typeof value !== "string") return false;
  return UUID_PATTERN.test(value.trim());
}

export function isAdminRole(value: string | null | undefined): value is AdminRole {
  return value === "student" || value === "department_head" || value === "admin";
}

export function isAdminAccountStatus(
  value: string | null | undefined,
): value is AdminAccountStatus {
  return (
    value === "pending" ||
    value === "active" ||
    value === "rejected" ||
    value === "suspended"
  );
}

/** Case-insensitive check preventing an Admin from modifying their own account. */
export function isSelfTarget(
  targetUserId: string | null | undefined,
  currentAdminUserId: string | null | undefined,
): boolean {
  if (!targetUserId || !currentAdminUserId) return false;
  return targetUserId.trim().toLowerCase() === currentAdminUserId.trim().toLowerCase();
}

export function getRoleLabel(role: AdminRole): string {
  return ROLE_LABELS[role];
}

export function getStatusLabel(status: AdminAccountStatus): string {
  return STATUS_LABELS[status];
}

export function parseAdminStatusParam(
  rawStatus: string | null | undefined,
): AdminAccountStatus | undefined {
  if (!rawStatus) return undefined;
  const normalized = rawStatus.trim().toLowerCase();
  return isAdminAccountStatus(normalized) ? normalized : undefined;
}

export function parseAdminPageParam(rawPage: string | null | undefined): number {
  if (!rawPage) return 1;
  const trimmed = rawPage.trim();
  if (!/^\d+$/.test(trimmed)) return 1;
  const parsed = Number.parseInt(trimmed, 10);
  if (!Number.isSafeInteger(parsed) || parsed < 1) return 1;
  return parsed;
}

export function computePagination(
  totalCount: number,
  page: number,
  pageSize = DEFAULT_ADMIN_PAGE_SIZE,
): {
  page: number;
  pageSize: number;
  totalPages: number;
  offset: number;
  hasPrevious: boolean;
  hasNext: boolean;
} {
  const safePageSize = Math.min(Math.max(Math.trunc(pageSize) || DEFAULT_ADMIN_PAGE_SIZE, 1), MAX_ADMIN_PAGE_SIZE);
  const safeTotal = Math.max(Math.trunc(totalCount) || 0, 0);
  const totalPages = Math.max(1, Math.ceil(safeTotal / safePageSize));
  const safePage = Math.max(Math.trunc(page) || 1, 1);
  const offset = (safePage - 1) * safePageSize;

  return {
    page: safePage,
    pageSize: safePageSize,
    totalPages,
    offset,
    hasPrevious: safePage > 1,
    hasNext: safePage < totalPages,
  };
}

/**
 * Filter the currently loaded page of accounts client-side by name/email search
 * and optional role. Backend `GET /api/v1/admin/accounts` handles status & paging.
 */
export function filterAccountsOnPage(
  items: ReadonlyArray<AccountSummary>,
  filters: { search?: string; role?: AdminRole | "all" },
): AccountSummary[] {
  const query = filters.search?.trim().toLowerCase() ?? "";
  const roleFilter = filters.role ?? "all";

  return items.filter((account) => {
    if (roleFilter !== "all" && account.role !== roleFilter) {
      return false;
    }
    if (!query) {
      return true;
    }
    const name = account.full_name?.toLowerCase() ?? "";
    const email = account.email?.toLowerCase() ?? "";
    const deptCode = account.department_code?.toLowerCase() ?? "";
    const deptName = account.department_name?.toLowerCase() ?? "";
    return (
      name.includes(query) ||
      email.includes(query) ||
      deptCode.includes(query) ||
      deptName.includes(query)
    );
  });
}

export function mapAdminApiErrorCode(code: string | null | undefined): string {
  switch (code) {
    case "missing_token":
    case "invalid_token":
      return "Your session has expired. Please sign in again.";
    case "email_not_confirmed":
      return "Please confirm your email address before continuing.";
    case "admin_required":
    case "forbidden":
      return "Administrator access is required for this action.";
    case "self_modification_forbidden":
      return "You cannot modify your own account.";
    case "account_not_found":
      return "The target account could not be found.";
    case "department_not_found":
      return "The requested department could not be found.";
    case "department_status_conflict":
      return "Cannot deactivate a department while Department Heads are still assigned. Remove all assigned heads first.";
    case "invalid_department_status":
      return "The department status change could not be processed due to invalid input.";
    case "invalid_request":
      return "The requested change could not be processed due to invalid input.";
    case "conflict":
      return "This action conflicts with an account rule or existing assignment.";
    case "upstream_unavailable":
    case "auth_service_unavailable":
      return "The authentication or database service is temporarily unavailable. Please try again.";
    default:
      return "Unable to complete the admin request. Please try again.";
  }
}
