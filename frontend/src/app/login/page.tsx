import type { Metadata } from "next";
import Link from "next/link";

import { AuthCard } from "@/components/auth/auth-card";
import { LoginForm } from "@/components/auth/login-form";
import { mapCallbackErrorCode, sanitizeNextPath } from "@/lib/auth/validation";

export const metadata: Metadata = { title: "Sign in" };

type LoginPageProps = {
  searchParams: Promise<{ next?: string; error?: string }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const nextPath = sanitizeNextPath(params.next, "/dashboard");
  const initialError = mapCallbackErrorCode(params.error);

  return (
    <AuthCard
      title="Sign in to StudentOS"
      description="Enter your college account credentials to continue."
      footer={
        <p>
          New to StudentOS?{" "}
          <Link href="/register" className="font-medium text-primary hover:underline">
            Create an account
          </Link>
        </p>
      }
    >
      <LoginForm nextPath={nextPath} initialError={initialError} />
    </AuthCard>
  );
}
