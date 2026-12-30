import type { Metadata } from "next";
import Link from "next/link";

import { AuthCard } from "@/components/auth/auth-card";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { buttonVariants } from "@/components/ui/button";
import { getSupabaseConfigOrNull } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Set new password" };

export const dynamic = "force-dynamic";

export default async function ResetPasswordPage() {
  if (!getSupabaseConfigOrNull()) {
    return (
      <AuthCard
        title="Authentication is not configured"
        description="Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in frontend/.env.local."
      >
        <Link href="/" className={buttonVariants({ variant: "outline", className: "w-full" })}>
          Back to home
        </Link>
      </AuthCard>
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return (
      <AuthCard
        title="Recovery link expired or invalid"
        description="Request a new password reset email to continue updating your password."
      >
        <div className="space-y-3">
          <Link href="/forgot-password" className={buttonVariants({ className: "w-full" })}>
            Request new reset link
          </Link>
          <Link href="/login" className={buttonVariants({ variant: "outline", className: "w-full" })}>
            Back to sign in
          </Link>
        </div>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Set a new password"
      description="Choose a strong new password for your StudentOS account."
    >
      <ResetPasswordForm />
    </AuthCard>
  );
}
