"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import {
  assignDepartmentHeadAction,
  removeDepartmentHeadAction,
  setAccountRoleAction,
  setAccountStatusAction,
} from "@/app/dashboard/admin/actions";
import {
  AccountActionDialog,
  getEligibleRoleOptions,
  type AdminDialogAction,
} from "@/components/admin/account-action-dialog";
import { EmptyState } from "@/components/dashboard/empty-state";
import { PageHeader } from "@/components/dashboard/page-header";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  ADMIN_ROLE_OPTIONS,
  ADMIN_STATUS_OPTIONS,
  computePagination,
  filterAccountsOnPage,
  getRoleLabel,
  getStatusLabel,
  isSelfTarget,
  type AccountListResponse,
  type AccountSummary,
  type AdminAccountStatus,
  type AdminActionResult,
  type AdminRole,
  type DepartmentSummary,
} from "@/lib/admin/types";
import { cn } from "@/lib/utils";

type AdminAccountsClientProps = {
  currentAdminUserId: string;
  selectedStatus?: AdminAccountStatus;
  currentPage: number;
  pageSize: number;
  accountsResult: AdminActionResult<AccountListResponse>;
  departmentsResult: AdminActionResult<DepartmentSummary[]>;
};

const STATUS_BADGE_CLASSES: Record<AdminAccountStatus, string> = {
  pending: "border-border bg-secondary text-secondary-foreground",
  active: "border-success/30 bg-success/10 text-success",
  rejected: "border-destructive/30 bg-destructive/10 text-destructive",
  suspended: "border-destructive/30 bg-destructive/10 text-destructive",
};

const ROLE_BADGE_CLASSES: Record<AdminRole, string> = {
  admin: "border-primary/30 bg-primary/10 text-primary",
  department_head: "border-official/30 bg-official/10 text-official",
  student: "border-border bg-muted text-muted-foreground",
};

function buildAdminHref(status: AdminAccountStatus | undefined, page: number): string {
  const query = new URLSearchParams();
  if (status) {
    query.set("status", status);
  }
  if (page > 1) {
    query.set("page", String(page));
  }
  const suffix = query.toString();
  return suffix ? `/dashboard/admin?${suffix}` : "/dashboard/admin";
}

function formatDepartment(account: AccountSummary): string {
  if (!account.department_code && !account.department_name) {
    return "—";
  }
  if (account.department_code && account.department_name) {
    return `${account.department_code} · ${account.department_name}`;
  }
  return account.department_name ?? account.department_code ?? "—";
}

function getActionLabel(action: AdminDialogAction): string {
  switch (action.type) {
    case "approve":
      return "Account approved.";
    case "reject":
      return "Account rejected.";
    case "suspend":
      return "Account suspended.";
    case "reactivate":
      return "Account reactivated.";
    case "reopen":
      return "Registration reopened and moved back to pending.";
    case "change_role":
      return "Account role updated.";
    case "assign_head":
      return "Department Head assigned.";
    case "remove_head":
      return "Department Head assignment removed.";
  }
}

export function AdminAccountsClient({
  currentAdminUserId,
  selectedStatus,
  currentPage,
  pageSize,
  accountsResult,
  departmentsResult,
}: AdminAccountsClientProps) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<AdminRole | "all">("all");
  const [activeDialog, setActiveDialog] = useState<AdminDialogAction | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; message: string } | null>(
    null,
  );

  const departments = departmentsResult.ok ? departmentsResult.data : [];
  const departmentsError = departmentsResult.ok ? null : departmentsResult.message;

  const pageData = accountsResult.ok ? accountsResult.data : null;
  const totalCount = pageData?.total_count ?? 0;
  const pagination = computePagination(totalCount, currentPage, pageSize);

  const visibleItems = useMemo(() => {
    if (!pageData) return [];
    return filterAccountsOnPage(pageData.items, { search, role: roleFilter });
  }, [pageData, search, roleFilter]);

  function openDialog(action: AdminDialogAction) {
    setDialogError(null);
    setFeedback(null);
    setActiveDialog(action);
  }

  function closeDialog() {
    if (submitting) return;
    setDialogError(null);
    setActiveDialog(null);
  }

  async function handleConfirm(payload: { role?: AdminRole; departmentId?: string }) {
    if (!activeDialog || submitting) return;
    const { account, type } = activeDialog;

    if (isSelfTarget(account.user_id, currentAdminUserId)) {
      setDialogError("You cannot modify your own account.");
      return;
    }

    setSubmitting(true);
    setDialogError(null);

    try {
      let result: AdminActionResult<unknown>;
      switch (type) {
        case "approve":
        case "reactivate":
          result = await setAccountStatusAction(account.user_id, "active");
          break;
        case "reject":
          result = await setAccountStatusAction(account.user_id, "rejected");
          break;
        case "reopen":
          result = await setAccountStatusAction(account.user_id, "pending");
          break;
        case "suspend":
          result = await setAccountStatusAction(account.user_id, "suspended");
          break;
        case "change_role":
          result = await setAccountRoleAction(account.user_id, payload.role ?? "");
          break;
        case "assign_head":
          result = await assignDepartmentHeadAction(account.user_id, payload.departmentId ?? "");
          break;
        case "remove_head":
          result = await removeDepartmentHeadAction(account.user_id);
          break;
      }

      if (!result.ok) {
        setDialogError(result.message);
        return;
      }

      setFeedback({ kind: "success", message: getActionLabel(activeDialog) });
      setActiveDialog(null);
      router.refresh();
    } catch {
      setDialogError("Unable to complete the action. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  function renderAccountActions(account: AccountSummary) {
    const isSelf = isSelfTarget(account.user_id, currentAdminUserId);
    if (isSelf) {
      return (
        <span className="text-xs text-muted-foreground">Self-modification disabled</span>
      );
    }

    const hasDepartment = Boolean(account.department_id);
    const isAdminAccount = account.role === "admin";
    const isStudentAccount = account.role === "student";
    const isDepartmentHeadAccount = account.role === "department_head";
    const eligibleRoles = getEligibleRoleOptions(account.role);

    if (isAdminAccount) {
      return (
        <span className="text-xs text-muted-foreground">No actions available for Admin accounts</span>
      );
    }

    return (
      <div className="flex flex-wrap items-center gap-1.5">
        {account.status === "pending" && !isAdminAccount ? (
          <>
            <Button
              size="sm"
              disabled={submitting}
              onClick={() => openDialog({ type: "approve", account })}
            >
              Approve
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={submitting}
              onClick={() => openDialog({ type: "reject", account })}
            >
              Reject
            </Button>
          </>
        ) : null}

        {account.status === "active" ? (
          <>
            {!isAdminAccount ? (
              <Button
                variant="outline"
                size="sm"
                disabled={submitting}
                onClick={() => openDialog({ type: "suspend", account })}
              >
                Suspend
              </Button>
            ) : null}
            {eligibleRoles.length > 0 ? (
              <Button
                variant="outline"
                size="sm"
                disabled={submitting}
                onClick={() => openDialog({ type: "change_role", account })}
              >
                Change role
              </Button>
            ) : null}
            {isStudentAccount ? (
              <Button
                variant="outline"
                size="sm"
                disabled={submitting}
                onClick={() => openDialog({ type: "assign_head", account })}
              >
                Assign head
              </Button>
            ) : null}
            {isDepartmentHeadAccount && hasDepartment ? (
              <Button
                variant="ghost"
                size="sm"
                disabled={submitting}
                onClick={() => openDialog({ type: "remove_head", account })}
              >
                Remove head
              </Button>
            ) : null}
          </>
        ) : null}

        {account.status === "suspended" && !isAdminAccount ? (
          <Button
            size="sm"
            disabled={submitting}
            onClick={() => openDialog({ type: "reactivate", account })}
          >
            Reactivate
          </Button>
        ) : null}

        {account.status === "rejected" && !isAdminAccount ? (
          <Button
            variant="outline"
            size="sm"
            disabled={submitting}
            onClick={() => openDialog({ type: "reopen", account })}
          >
            Reopen registration
          </Button>
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Account Management"
        description="Approve pending registrations, manage account status and roles, and assign Department Heads. Private student sources, files, and deadlines are never displayed here."
      />

      {feedback ? (
        <div
          role={feedback.kind === "success" ? "status" : "alert"}
          className={cn(
            "flex items-center justify-between gap-3 rounded-md border px-4 py-3 text-sm",
            feedback.kind === "success"
              ? "border-success/40 bg-success/5 text-foreground"
              : "border-destructive/40 bg-destructive/5 text-destructive",
          )}
        >
          <span>{feedback.message}</span>
          <Button variant="ghost" size="sm" onClick={() => setFeedback(null)}>
            Dismiss
          </Button>
        </div>
      ) : null}

      {departmentsError ? (
        <div
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          Departments could not be loaded: {departmentsError}
        </div>
      ) : null}

      {/* Server-side status filter tabs */}
      <nav aria-label="Filter accounts by status" className="flex flex-wrap gap-2">
        <Link
          href={buildAdminHref(undefined, 1)}
          aria-current={selectedStatus === undefined ? "page" : undefined}
          className={cn(
            buttonVariants({
              variant: selectedStatus === undefined ? "default" : "outline",
              size: "sm",
            }),
          )}
        >
          All
        </Link>
        {ADMIN_STATUS_OPTIONS.map((statusOption) => {
          const isActive = selectedStatus === statusOption;
          return (
            <Link
              key={statusOption}
              href={buildAdminHref(statusOption, 1)}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                buttonVariants({
                  variant: isActive ? "default" : "outline",
                  size: "sm",
                }),
              )}
            >
              {getStatusLabel(statusOption)}
            </Link>
          );
        })}
      </nav>

      {!accountsResult.ok ? (
        <Card className="p-6">
          <p role="alert" className="text-sm text-destructive">
            {accountsResult.message}
          </p>
          <Button
            className="mt-4"
            variant="outline"
            size="sm"
            onClick={() => router.refresh()}
          >
            Try again
          </Button>
        </Card>
      ) : (
        <Card className="space-y-4 p-4 sm:p-5">
          {/* Client-side search & role filter (current page only) */}
          <div className="space-y-2">
            <div className="grid gap-3 sm:grid-cols-[1fr_200px]">
              <div>
                <label htmlFor="admin-search" className="sr-only">
                  Search accounts on current page
                </label>
                <input
                  id="admin-search"
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search name, email, or department…"
                  className="flex h-10 w-full rounded-md border border-input bg-card px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                />
              </div>
              <div>
                <label htmlFor="admin-role-filter" className="sr-only">
                  Filter by role on current page
                </label>
                <select
                  id="admin-role-filter"
                  value={roleFilter}
                  onChange={(event) => setRoleFilter(event.target.value as AdminRole | "all")}
                  className="flex h-10 w-full rounded-md border border-input bg-card px-3 py-2 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <option value="all">All roles</option>
                  {ADMIN_ROLE_OPTIONS.map((role) => (
                    <option key={role} value={role}>
                      {getRoleLabel(role)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Status filter and pagination query the server. Search and role filter apply to the
              currently loaded page only ({pageData?.items.length ?? 0} of {totalCount} total).
            </p>
          </div>

          {pageData && pageData.items.length === 0 ? (
            <div className="py-4">
              <EmptyState
                icon="shield"
                title={currentPage > 1 ? "No accounts on this page" : "No accounts found"}
                description={
                  currentPage > 1
                    ? "This page is beyond the available results."
                    : "No accounts match the selected status filter."
                }
              />
              {currentPage > 1 ? (
                <div className="mt-4 text-center">
                  <Link
                    href={buildAdminHref(selectedStatus, 1)}
                    className={buttonVariants({ variant: "outline", size: "sm" })}
                  >
                    Go to page 1
                  </Link>
                </div>
              ) : null}
            </div>
          ) : visibleItems.length === 0 ? (
            <div className="py-4">
              <EmptyState
                icon="shield"
                title="No matching accounts on this page"
                description="Clear the search or role filter, or switch to another page or status tab."
              />
            </div>
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      <th className="py-2.5 pr-4">Account</th>
                      <th className="px-3 py-2.5">Role</th>
                      <th className="px-3 py-2.5">Status</th>
                      <th className="px-3 py-2.5">Department</th>
                      <th className="py-2.5 pl-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {visibleItems.map((account) => {
                      const isSelf = isSelfTarget(account.user_id, currentAdminUserId);
                      return (
                        <tr key={account.user_id} className="align-top">
                          <td className="py-3.5 pr-4">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-medium text-foreground">
                                {account.full_name || "Unnamed user"}
                              </span>
                              {isSelf ? <Badge>You</Badge> : null}
                            </div>
                            <p className="mt-0.5 break-all text-xs text-muted-foreground">
                              {account.email || "No email on record"}
                            </p>
                          </td>
                          <td className="px-3 py-3.5">
                            <Badge className={ROLE_BADGE_CLASSES[account.role]}>
                              {getRoleLabel(account.role)}
                            </Badge>
                          </td>
                          <td className="px-3 py-3.5">
                            <Badge className={STATUS_BADGE_CLASSES[account.status]}>
                              {getStatusLabel(account.status)}
                            </Badge>
                          </td>
                          <td className="px-3 py-3.5 text-xs text-muted-foreground">
                            {formatDepartment(account)}
                          </td>
                          <td className="py-3.5 pl-3">{renderAccountActions(account)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile cards */}
              <ul className="divide-y md:hidden">
                {visibleItems.map((account) => {
                  const isSelf = isSelfTarget(account.user_id, currentAdminUserId);
                  return (
                    <li key={account.user_id} className="space-y-3 py-4 first:pt-1 last:pb-1">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium text-foreground">
                            {account.full_name || "Unnamed user"}
                          </span>
                          {isSelf ? <Badge>You</Badge> : null}
                        </div>
                        <p className="mt-0.5 break-all text-xs text-muted-foreground">
                          {account.email || "No email on record"}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Badge className={ROLE_BADGE_CLASSES[account.role]}>
                          {getRoleLabel(account.role)}
                        </Badge>
                        <Badge className={STATUS_BADGE_CLASSES[account.status]}>
                          {getStatusLabel(account.status)}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Department: {formatDepartment(account)}
                      </p>
                      <div>{renderAccountActions(account)}</div>
                    </li>
                  );
                })}
              </ul>
            </>
          )}

          {/* Server-side pagination */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4 text-sm">
            <p className="text-xs text-muted-foreground">
              Page {pagination.page} of {pagination.totalPages} · {totalCount}{" "}
              {totalCount === 1 ? "account" : "accounts"}
            </p>
            <div className="flex items-center gap-2">
              {pagination.hasPrevious ? (
                <Link
                  href={buildAdminHref(selectedStatus, pagination.page - 1)}
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  Previous
                </Link>
              ) : (
                <Button variant="outline" size="sm" disabled>
                  Previous
                </Button>
              )}
              {pagination.hasNext ? (
                <Link
                  href={buildAdminHref(selectedStatus, pagination.page + 1)}
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  Next
                </Link>
              ) : (
                <Button variant="outline" size="sm" disabled>
                  Next
                </Button>
              )}
            </div>
          </div>
        </Card>
      )}

      {activeDialog ? (
        <AccountActionDialog
          key={`${activeDialog.type}-${activeDialog.account.user_id}`}
          action={activeDialog}
          departments={departments}
          departmentsError={departmentsError}
          submitting={submitting}
          errorMessage={dialogError}
          onCancel={closeDialog}
          onConfirm={handleConfirm}
        />
      ) : null}
    </div>
  );
}
