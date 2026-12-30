"use client";

import { useEffect, useId, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  getRoleLabel,
  type AccountSummary,
  type AdminRole,
  type DepartmentSummary,
} from "@/lib/admin/types";

/**
 * Role transitions offered directly via `admin_set_role`.
 * - Students use "Assign head" to become Department Heads (requires a department).
 * - Department Heads use "Remove head" to remove their assignment.
 * - Admin role changes are not offered from the UI to prevent accidental lockouts.
 */
export function getEligibleRoleOptions(currentRole: AdminRole): AdminRole[] {
  if (currentRole === "student") {
    return ["admin"];
  }
  return [];
}

export type AdminDialogAction =
  | { type: "approve"; account: AccountSummary }
  | { type: "reject"; account: AccountSummary }
  | { type: "suspend"; account: AccountSummary }
  | { type: "reactivate"; account: AccountSummary }
  | { type: "reopen"; account: AccountSummary }
  | { type: "change_role"; account: AccountSummary }
  | { type: "assign_head"; account: AccountSummary }
  | { type: "remove_head"; account: AccountSummary };

type AccountActionDialogProps = {
  action: AdminDialogAction;
  departments: ReadonlyArray<DepartmentSummary>;
  departmentsError: string | null;
  submitting: boolean;
  errorMessage: string | null;
  onCancel: () => void;
  onConfirm: (payload: { role?: AdminRole; departmentId?: string }) => void;
};

const SELECT_CLASSNAME =
  "flex h-10 w-full rounded-md border border-input bg-card px-3 py-2 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50";

function getDisplayName(account: AccountSummary): string {
  return account.full_name?.trim() || account.email || "this account";
}

function getDialogCopy(action: AdminDialogAction): {
  title: string;
  description: string;
  confirmLabel: string;
} {
  const name = getDisplayName(action.account);
  switch (action.type) {
    case "approve":
      return {
        title: "Approve account",
        description: `Approve ${name} so they can access StudentOS with their assigned role (${getRoleLabel(action.account.role)}).`,
        confirmLabel: "Approve account",
      };
    case "reject":
      return {
        title: "Reject account",
        description: `Reject ${name}. They will be blocked from accessing the StudentOS dashboard.`,
        confirmLabel: "Reject account",
      };
    case "suspend":
      return {
        title: "Suspend account",
        description: `Suspend ${name}. Their access to the StudentOS dashboard will be disabled immediately until reactivated.`,
        confirmLabel: "Suspend account",
      };
    case "reactivate":
      return {
        title: "Reactivate account",
        description: `Restore active access for ${name} (${getRoleLabel(action.account.role)}).`,
        confirmLabel: "Reactivate account",
      };
    case "reopen":
      return {
        title: "Reopen registration",
        description: `Move ${name} back to Pending so it can be reviewed again. This does not grant dashboard access yet.`,
        confirmLabel: "Reopen registration",
      };
    case "change_role":
      return {
        title: "Change role",
        description: `Select a new role for ${name}. Existing database role-transition rules still apply.`,
        confirmLabel: "Update role",
      };
    case "assign_head":
      return {
        title: "Assign Department Head",
        description: `Assign ${name} as a Department Head. Each department allows at most two active heads.`,
        confirmLabel: "Assign head",
      };
    case "remove_head":
      return {
        title: "Remove Department Head",
        description: `Remove ${name}'s department head assignment${action.account.department_name ? ` (${action.account.department_name})` : ""}.`,
        confirmLabel: "Remove head",
      };
  }
}

export function AccountActionDialog({
  action,
  departments,
  departmentsError,
  submitting,
  errorMessage,
  onCancel,
  onConfirm,
}: AccountActionDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const roleSelectId = useId();
  const deptSelectId = useId();

  const eligibleRoles =
    action.type === "change_role" ? getEligibleRoleOptions(action.account.role) : [];
  const [selectedRole, setSelectedRole] = useState<AdminRole>(
    eligibleRoles[0] ?? action.account.role,
  );
  const [selectedDepartmentId, setSelectedDepartmentId] = useState<string>(
    departments[0]?.department_id ?? "",
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.open) {
      dialog.showModal();
    }
    return () => {
      if (dialog.open) {
        dialog.close();
      }
    };
  }, []);

  const copy = getDialogCopy(action);
  const roleUnchanged =
    action.type === "change_role" &&
    (eligibleRoles.length === 0 ||
      !eligibleRoles.includes(selectedRole) ||
      selectedRole === action.account.role);
  const missingDepartment =
    action.type === "assign_head" && (!selectedDepartmentId || departments.length === 0);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(event) => {
        if (submitting) {
          event.preventDefault();
          return;
        }
        onCancel();
      }}
      onClick={(event) => {
        if (!submitting && event.target === event.currentTarget) {
          onCancel();
        }
      }}
      className="m-auto w-full max-w-md rounded-xl border bg-card p-6 text-card-foreground shadow-lg backdrop:bg-black/40"
    >
      <div className="space-y-4">
        <div>
          <h2 id={titleId} className="text-lg font-semibold tracking-tight">
            {copy.title}
          </h2>
          <p className="mt-1.5 text-sm leading-6 text-muted-foreground">{copy.description}</p>
        </div>

        <div className="rounded-md border bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
          <p className="font-medium text-foreground">{action.account.full_name || "Unnamed user"}</p>
          <p className="mt-0.5 break-all">{action.account.email || "No email on record"}</p>
        </div>

        {action.type === "change_role" ? (
          <div className="space-y-1.5">
            <label htmlFor={roleSelectId} className="block text-sm font-medium text-foreground">
              New role
            </label>
            <select
              id={roleSelectId}
              className={SELECT_CLASSNAME}
              value={selectedRole}
              onChange={(event) => setSelectedRole(event.target.value as AdminRole)}
              disabled={submitting || eligibleRoles.length === 0}
            >
              {eligibleRoles.map((role) => (
                <option key={role} value={role}>
                  {getRoleLabel(role)}
                </option>
              ))}
            </select>
            <p className="text-xs leading-5 text-muted-foreground">
              To assign a student as a Department Head, use <strong>Assign head</strong>. Existing
              database role-transition rules are enforced server-side.
            </p>
          </div>
        ) : null}

        {action.type === "assign_head" ? (
          <div className="space-y-1.5">
            <label htmlFor={deptSelectId} className="block text-sm font-medium text-foreground">
              Department
            </label>
            {departmentsError ? (
              <p role="alert" className="text-xs text-destructive">
                {departmentsError}
              </p>
            ) : departments.length === 0 ? (
              <p className="text-xs text-muted-foreground">No active departments available.</p>
            ) : (
              <select
                id={deptSelectId}
                className={SELECT_CLASSNAME}
                value={selectedDepartmentId}
                onChange={(event) => setSelectedDepartmentId(event.target.value)}
                disabled={submitting}
              >
                {departments.map((dept) => (
                  <option key={dept.department_id} value={dept.department_id}>
                    {dept.code} — {dept.name}
                  </option>
                ))}
              </select>
            )}
          </div>
        ) : null}

        {errorMessage ? (
          <div
            role="alert"
            className="rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive"
          >
            {errorMessage}
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
          <Button variant="outline" size="sm" onClick={onCancel} disabled={submitting}>
            Cancel
          </Button>
          <Button
            size="sm"
            disabled={submitting || roleUnchanged || missingDepartment}
            onClick={() =>
              onConfirm({
                role: action.type === "change_role" ? selectedRole : undefined,
                departmentId: action.type === "assign_head" ? selectedDepartmentId : undefined,
              })
            }
          >
            {submitting ? "Saving…" : copy.confirmLabel}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
