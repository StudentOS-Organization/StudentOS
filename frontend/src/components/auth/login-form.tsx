"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { PasswordField, TextField } from "@/components/auth/form-field";
import { Button } from "@/components/ui/button";
import {
  isEmailNotConfirmedError,
  mapLoginErrorMessage,
  sanitizeNextPath,
  validateLoginInput,
  type FieldErrors,
} from "@/lib/auth/validation";
import { createClient } from "@/lib/supabase/client";
import { SupabaseConfigError } from "@/lib/supabase/config";

type LoginFormProps = {
  nextPath?: string;
  initialError?: string | null;
};

export function LoginForm({ nextPath, initialError }: LoginFormProps) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(initialError ?? null);
  const [emailUnconfirmed, setEmailUnconfirmed] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setEmailUnconfirmed(false);

    const errors = validateLoginInput({ email, password });
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        setEmailUnconfirmed(isEmailNotConfirmedError(error.message));
        setFormError(mapLoginErrorMessage(error.message));
        return;
      }

      // Navigate to the requested relative path. The server layout authorizes access.
      const target = sanitizeNextPath(nextPath, "/dashboard");
      router.replace(target);
      router.refresh();
    } catch (err) {
      if (err instanceof SupabaseConfigError) {
        setFormError(
          "Authentication is not configured properly for this environment. Please contact your administrator.",
        );
      } else if (err instanceof TypeError) {
        setFormError(
          "Unable to reach the authentication service. Check your internet connection and try again.",
        );
      } else {
        setFormError("An unexpected error occurred while signing in. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {formError ? (
        <div
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2.5 text-sm text-destructive"
        >
          <p>{formError}</p>
          {emailUnconfirmed ? (
            <p className="mt-1 text-xs text-muted-foreground">
              Once confirmed, return here to sign in.
            </p>
          ) : null}
        </div>
      ) : null}

      <TextField
        id="login-email"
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

      <div className="space-y-1">
        <PasswordField
          id="login-password"
          name="password"
          label="Password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={fieldErrors.password}
          disabled={loading}
          required
        />
        <div className="text-right">
          <Link
            href="/forgot-password"
            className="text-xs font-medium text-primary hover:underline"
          >
            Forgot password?
          </Link>
        </div>
      </div>

      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
