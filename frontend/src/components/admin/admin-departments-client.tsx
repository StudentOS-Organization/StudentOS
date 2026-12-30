"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { setDepartmentStatusAction } from "@/app/dashboard/admin/actions";
import {
  DepartmentStatusDialog,
  type DepartmentStatusDialogAction,
} from "@/components/admin/department-status-dialog";
import { EmptyState } from "@/components/dashboard/empty-state";
import { PageHeader } from "@/components/dashboard/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type {
  AdminActionResult,
  DepartmentHeadInfo,
  DepartmentOverviewItem,
  DepartmentOverviewListResponse,
} from "@/lib/admin/types";
import { cn } from "@/lib/utils";

type AdminDepartmentsClientProps = {
  overviewResult: AdminActionResult<DepartmentOverviewListResponse>;
};

function renderHeadsList(heads: ReadonlyArray<DepartmentHeadInfo>) {
  if (heads.length === 0) {
    return <span className="text-xs text-muted-foreground">No heads assigned</span>;
  }

  return (
    <ul className="space-y-2">
      {heads.map((head) => (
        <li key={head.user_id} className="text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge className="border-official/30 bg-official/10 text-official">
              Slot {head.slot}
            </Badge>
            <span className="font-medium text-foreground">
              {head.full_name?.trim() || "Unnamed user"}
            </span>
          </div>
          <p className="mt-0.5 break-all text-muted-foreground">
            {head.email?.trim() || "No email on record"}
          </p>
        </li>
      ))}
    </ul>
  );
}

export function AdminDepartmentsClient({ overviewResult }: AdminDepartmentsClientProps) {
  const router = useRouter();
  const [activeDialog, setActiveDialog] = useState<DepartmentStatusDialogAction | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; message: string } | null>(
    null,
  );

  const departments = overviewResult.ok ? overviewResult.data.items : [];
  const totalDepartments = departments.length;
  const activeCount = departments.filter((d) => d.is_active).length;
  const inactiveCount = totalDepartments - activeCount;
  const availableSlotsTotal = departments.reduce((sum, d) => sum + d.available_slots, 0);

  function openDialog(department: DepartmentOverviewItem, nextIsActive: boolean) {
    setDialogError(null);
    setFeedback(null);
    setActiveDialog({ department, nextIsActive });
  }

  function closeDialog() {
    if (submitting) return;
    setDialogError(null);
    setActiveDialog(null);
  }

  async function handleConfirm() {
    if (!activeDialog || submitting) return;

    setSubmitting(true);
    setDialogError(null);

    try {
      const result = await setDepartmentStatusAction(
        activeDialog.department.department_id,
        activeDialog.nextIsActive,
      );

      if (!result.ok) {
        setDialogError(result.message);
        return;
      }

      const verb = activeDialog.nextIsActive ? "activated" : "deactivated";
      setFeedback({
        kind: "success",
        message: `${activeDialog.department.code} — ${activeDialog.department.name} has been ${verb}.`,
      });
      setActiveDialog(null);
      router.refresh();
    } catch {
      setDialogError("Unable to update department status. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  function renderAction(department: DepartmentOverviewItem, layout: "desktop" | "mobile") {
    if (!department.is_active) {
      return (
        <Button
          size="sm"
          disabled={submitting}
          onClick={() => openDialog(department, true)}
        >
          Activate
        </Button>
      );
    }

    const hasAssignedHeads = department.occupied_slots > 0;
    const reasonId = `deactivate-reason-${layout}-${department.department_id}`;
    return (
      <div className="space-y-1">
        <Button
          variant="outline"
          size="sm"
          disabled={submitting || hasAssignedHeads}
          aria-describedby={hasAssignedHeads ? reasonId : undefined}
          onClick={() => openDialog(department, false)}
        >
          Deactivate
        </Button>
        {hasAssignedHeads ? (
          <p id={reasonId} className="max-w-52 text-xs leading-4 text-muted-foreground">
            Remove assigned heads in{" "}
            <Link href="/dashboard/admin" className="font-medium text-primary hover:underline">
              Accounts
            </Link>{" "}
            before deactivating.
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Department Management"
        description="Monitor department active status, assigned Department Heads (maximum two per department), and available slots. Private student data is never displayed here."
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

      {!overviewResult.ok ? (
        <Card className="p-6">
          <p role="alert" className="text-sm text-destructive">
            {overviewResult.message}
          </p>
          <Button className="mt-4" variant="outline" size="sm" onClick={() => router.refresh()}>
            Try again
          </Button>
        </Card>
      ) : (
        <>
          {/* Summary cards */}
          <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="p-4">
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Total departments
              </dt>
              <dd className="mt-1 text-2xl font-semibold tracking-tight">{totalDepartments}</dd>
            </Card>
            <Card className="p-4">
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Active departments
              </dt>
              <dd className="mt-1 text-2xl font-semibold tracking-tight text-success">
                {activeCount}
              </dd>
            </Card>
            <Card className="p-4">
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Inactive departments
              </dt>
              <dd className="mt-1 text-2xl font-semibold tracking-tight text-muted-foreground">
                {inactiveCount}
              </dd>
            </Card>
            <Card className="p-4">
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Available head slots
              </dt>
              <dd className="mt-1 text-2xl font-semibold tracking-tight text-primary">
                {availableSlotsTotal}
              </dd>
            </Card>
          </dl>

          {departments.length === 0 ? (
            <EmptyState
              icon="building"
              title="No departments found"
              description="No department records were returned from the server."
            />
          ) : (
            <Card className="p-4 sm:p-5">
              {/* Desktop table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      <th className="py-2.5 pr-4">Department</th>
                      <th className="px-3 py-2.5">Status</th>
                      <th className="px-3 py-2.5">Head slots</th>
                      <th className="px-3 py-2.5">Assigned heads</th>
                      <th className="py-2.5 pl-3">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {departments.map((department) => (
                      <tr key={department.department_id} className="align-top">
                        <td className="py-3.5 pr-4">
                          <p className="font-medium text-foreground">{department.name}</p>
                          <p className="mt-0.5 font-mono text-xs text-muted-foreground">
                            {department.code}
                          </p>
                        </td>
                        <td className="px-3 py-3.5">
                          <Badge
                            className={
                              department.is_active
                                ? "border-success/30 bg-success/10 text-success"
                                : "border-border bg-muted text-muted-foreground"
                            }
                          >
                            {department.is_active ? "Active" : "Inactive"}
                          </Badge>
                        </td>
                        <td className="px-3 py-3.5 text-xs">
                          <p className="font-medium text-foreground">
                            {department.occupied_slots}/{department.max_heads} occupied
                          </p>
                          <p className="mt-0.5 text-muted-foreground">
                            {department.available_slots} available
                          </p>
                        </td>
                        <td className="px-3 py-3.5">{renderHeadsList(department.heads)}</td>
                        <td className="py-3.5 pl-3">{renderAction(department, "desktop")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile cards */}
              <ul className="divide-y md:hidden">
                {departments.map((department) => (
                  <li key={department.department_id} className="space-y-3 py-4 first:pt-1 last:pb-1">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-medium text-foreground">{department.name}</p>
                        <p className="mt-0.5 font-mono text-xs text-muted-foreground">
                          {department.code}
                        </p>
                      </div>
                      <Badge
                        className={
                          department.is_active
                            ? "border-success/30 bg-success/10 text-success"
                            : "border-border bg-muted text-muted-foreground"
                        }
                      >
                        {department.is_active ? "Active" : "Inactive"}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Head slots:{" "}
                      <span className="font-medium text-foreground">
                        {department.occupied_slots}/{department.max_heads} occupied
                      </span>{" "}
                      ({department.available_slots} available)
                    </p>
                    <div>{renderHeadsList(department.heads)}</div>
                    <div>{renderAction(department, "mobile")}</div>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </>
      )}

      {activeDialog ? (
        <DepartmentStatusDialog
          key={`${activeDialog.department.department_id}-${String(activeDialog.nextIsActive)}`}
          action={activeDialog}
          submitting={submitting}
          errorMessage={dialogError}
          onCancel={closeDialog}
          onConfirm={handleConfirm}
        />
      ) : null}
    </div>
  );
}
