import Link from "next/link";

import { AuthCard } from "@/components/auth/auth-card";
import { LogoutButton } from "@/components/auth/logout-button";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";

export type NonActiveState =
  | "pending"
  | "rejected"
  | "suspended"
  | "email_unconfirmed"
  | "missing_profile"
  | "forbidden"
  | "unconfigured"
  | "error";

const STATE_COPY: Record<
  NonActiveState,
  { badge: string; title: string; description: string; detail: string; showSignOut: boolean }
> = {
  pending: {
    badge: "Pending approval",
    title: "Your account is awaiting approval",
    description: "You are signed in, but an administrator has not approved your account yet.",
    detail:
      "You will get access to the StudentOS dashboard as soon as your account status is changed to active.",
    showSignOut: true,
  },
  rejected: {
    badge: "Access denied",
    title: "Your access request was rejected",
    description: "This account does not have permission to access the StudentOS dashboard.",
    detail: "If you believe this is a mistake, contact your department administrator.",
    showSignOut: true,
  },
  suspended: {
    badge: "Suspended",
    title: "Your account is suspended",
    description: "Access to StudentOS is currently disabled for this account.",
    detail: "Contact your college administrator if you need help restoring access.",
    showSignOut: true,
  },
  email_unconfirmed: {
    badge: "Email verification required",
    title: "Confirm your email address",
    description: "Your email address has not been verified yet.",
    detail:
      "Open the confirmation link sent to your inbox, then sign in again to continue.",
    showSignOut: true,
  },
  missing_profile: {
    badge: "Profile unavailable",
    title: "We could not find your access profile",
    description: "Your account is signed in, but no StudentOS profile record was returned.",
    detail: "Please sign out and try again later, or contact your administrator.",
    showSignOut: true,
  },
  forbidden: {
    badge: "Access denied",
    title: "Administrator access required",
    description: "You do not have permission to view this page.",
    detail: "Only active StudentOS administrators can access account management.",
    showSignOut: false,
  },
  unconfigured: {
    badge: "Configuration required",
    title: "Authentication is not configured",
    description: "This frontend environment is missing Supabase public configuration.",
    detail:
      "Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in frontend/.env.local.",
    showSignOut: false,
  },
  error: {
    badge: "Access check failed",
    title: "Unable to verify account access",
    description: "We could not confirm your account status right now.",
    detail: "For security, dashboard access is paused until verification succeeds. Please try again.",
    showSignOut: true,
  },
};

export function AccountStatusView({ state }: { state: NonActiveState }) {
  const copy = STATE_COPY[state];

  return (
    <AuthCard title={copy.title} description={copy.description}>
      <div className="space-y-5">
        <Badge>{copy.badge}</Badge>
        <p className="text-sm leading-6 text-muted-foreground">{copy.detail}</p>
        <div className="flex flex-wrap items-center gap-3 pt-1">
          {copy.showSignOut ? <LogoutButton variant="default" size="default" /> : null}
          <Link href="/" className={buttonVariants({ variant: "outline", size: "default" })}>
            Back to home
          </Link>
        </div>
      </div>
    </AuthCard>
  );
}
