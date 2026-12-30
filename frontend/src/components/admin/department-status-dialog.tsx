"use client";

import { useEffect, useId, useRef } from "react";

import { Button } from "@/components/ui/button";
import type { DepartmentOverviewItem } from "@/lib/admin/types";

export type DepartmentStatusDialogAction = {
  department: DepartmentOverviewItem;
  nextIsActive: boolean;
};

type DepartmentStatusDialogProps = {
  action: DepartmentStatusDialogAction;
  submitting: boolean;
  errorMessage: string | null;
  onCancel: () => void;
  onConfirm: () => void;
};

export function DepartmentStatusDialog({
  action,
  submitting,
  errorMessage,
  onCancel,
  onConfirm,
}: DepartmentStatusDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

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

  const { department, nextIsActive } = action;
  const title = nextIsActive ? "Activate department" : "Deactivate department";
  const description = nextIsActive
    ? `Reactivate ${department.code} — ${department.name}. Active Department Heads can publish official content again and published updates will be visible to active students.`
    : `Deactivate ${department.code} — ${department.name}. Existing content is preserved safely, new publishing will be blocked, and published content for this department will be hidden until reactivated.`;
  const confirmLabel = nextIsActive ? "Activate department" : "Deactivate department";

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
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
            {title}
          </h2>
          <p id={descriptionId} className="mt-1.5 text-sm leading-6 text-muted-foreground">
            {description}
          </p>
        </div>

        <div className="rounded-md border bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
          <p className="font-medium text-foreground">
            {department.code} · {department.name}
          </p>
          <p className="mt-0.5">
            Assigned heads: {department.occupied_slots}/{department.max_heads}
          </p>
        </div>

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
          <Button size="sm" onClick={onConfirm} disabled={submitting}>
            {submitting ? "Saving…" : confirmLabel}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
