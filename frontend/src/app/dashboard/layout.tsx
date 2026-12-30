import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import { AccountStatusView } from "@/components/auth/account-status-view";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { getVerifiedAccess } from "@/lib/auth/dal";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: Readonly<{ children: ReactNode }>) {
  const access = await getVerifiedAccess();

  if (access.state === "unauthenticated") {
    redirect("/login?next=/dashboard");
  }

  if (access.state !== "active") {
    return <AccountStatusView state={access.state} />;
  }

  return <DashboardShell userRole={access.role}>{children}</DashboardShell>;
}
