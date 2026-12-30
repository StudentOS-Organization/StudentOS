"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

import { PasswordField } from "@/components/auth/form-field";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  MIN_PASSWORD_LENGTH,
  validatePasswordUpdateInput,
  type FieldErrors,
} from "@/lib/auth/validation";
import { createClient } from "@/lib/supabase/client";

export function ResetPasswordForm() {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [updated, setUpdated] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const errors = validatePasswordUpdateInput({ password, confirmPassword });
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        setFormError("Unable to update password. Your recovery link may have expired—request a new one.");
        return;
      }

      setPassword("");
      setConfirmPassword("");
      setUpdated(true);
    } catch {
      setFormError("Unable to reach authentication service. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (updated) {
    return (
      <div className="space-y-4">
        <div
          role="status"
          className="rounded-md border border-success/40 bg-success/5 px-4 py-3 text-sm leading-6 text-foreground"
        >
          Your password has been updated.
        </div>
        <Link href="/dashboard" className={buttonVariants({ className: "w-full" })}>
          Continue to dashboard
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {formError ? (
        <div
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2.5 text-sm text-destructive"
        >
          {formError}
        </div>
      ) : null}

      <PasswordField
        id="reset-password"
        name="password"
        label="New password"
        autoComplete="new-password"
        hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        error={fieldErrors.password}
        disabled={loading}
        required
      />

      <PasswordField
        id="reset-confirm-password"
        name="confirmPassword"
        label="Confirm new password"
        autoComplete="new-password"
        value={confirmPassword}
        onChange={(e) => setConfirmPassword(e.target.value)}
        error={fieldErrors.confirmPassword}
        disabled={loading}
        required
      />

      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? "Updating password…" : "Update password"}
      </Button>
    </form>
  );
}
