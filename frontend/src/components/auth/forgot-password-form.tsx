"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

import { TextField } from "@/components/auth/form-field";
import { Button, buttonVariants } from "@/components/ui/button";
import { validateEmailInput, type FieldErrors } from "@/lib/auth/validation";
import { createClient } from "@/lib/supabase/client";

const GENERIC_SUCCESS_MESSAGE =
  "If an account exists for that email address, we have sent a password reset link. Check your inbox and spam folder.";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const errors = validateEmailInput(email);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const redirectTo = `${window.location.origin}/auth/callback?next=/reset-password`;
      await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo });
      // Always show the same generic message to avoid exposing whether an email exists.
      setSubmitted(true);
    } catch {
      setFormError("Unable to reach authentication service. Check your configuration and try again.");
    } finally {
      setLoading(false);
    }
  }

  if (submitted) {
    return (
      <div className="space-y-4">
        <div
          role="status"
          className="rounded-md border border-success/40 bg-success/5 px-4 py-3 text-sm leading-6 text-foreground"
        >
          {GENERIC_SUCCESS_MESSAGE}
        </div>
        <Link href="/login" className={buttonVariants({ variant: "outline", className: "w-full" })}>
          Back to sign in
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

      <TextField
        id="forgot-email"
        name="email"
        type="email"
        label="Email"
        autoComplete="email"
        placeholder="you@college.edu"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        error={fieldErrors.email}
        disabled={loading}
        required
      />

      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? "Sending link…" : "Send reset link"}
      </Button>
    </form>
  );
}
