"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

import { PasswordField, TextField } from "@/components/auth/form-field";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  MIN_PASSWORD_LENGTH,
  mapRegistrationErrorMessage,
  validateRegistrationInput,
  type FieldErrors,
} from "@/lib/auth/validation";
import { createClient } from "@/lib/supabase/client";

export function RegisterForm() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const errors = validateRegistrationInput({
      fullName,
      email,
      password,
      confirmPassword,
    });
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const emailRedirectTo = `${window.location.origin}/auth/callback?next=/dashboard`;

      // Only submit `full_name` metadata. Never submit `role` or `status`.
      // The database signup trigger assigns `student` and `pending`.
      const { error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo,
          data: {
            full_name: fullName.trim(),
          },
        },
      });

      if (error) {
        setFormError(mapRegistrationErrorMessage(error.message));
        return;
      }

      setPassword("");
      setConfirmPassword("");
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
          className="rounded-md border border-success/40 bg-success/5 px-4 py-3 text-sm text-foreground"
        >
          <p className="font-medium">Check your email to confirm your account</p>
          <p className="mt-1 leading-6 text-muted-foreground">
            We sent a verification link to your email address. After confirming your email, your
            account will remain <strong>pending</strong> until an administrator approves it.
          </p>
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
        id="register-full-name"
        name="fullName"
        type="text"
        label="Full name"
        autoComplete="name"
        placeholder="Your full name"
        value={fullName}
        onChange={(e) => setFullName(e.target.value)}
        error={fieldErrors.fullName}
        disabled={loading}
        required
      />

      <TextField
        id="register-email"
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

      <PasswordField
        id="register-password"
        name="password"
        label="Password"
        autoComplete="new-password"
        hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        error={fieldErrors.password}
        disabled={loading}
        required
      />

      <PasswordField
        id="register-confirm-password"
        name="confirmPassword"
        label="Confirm password"
        autoComplete="new-password"
        value={confirmPassword}
        onChange={(e) => setConfirmPassword(e.target.value)}
        error={fieldErrors.confirmPassword}
        disabled={loading}
        required
      />

      <p className="text-xs leading-5 text-muted-foreground">
        New accounts are created as pending student accounts and require administrator approval
        before accessing the dashboard.
      </p>

      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? "Creating account…" : "Create account"}
      </Button>
    </form>
  );
}
