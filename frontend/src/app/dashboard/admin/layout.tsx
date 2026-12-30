import type { ReactNode } from "react";

import { AdminNavTabs } from "@/components/admin/admin-nav-tabs";
import { AccountStatusView } from "@/components/auth/account-status-view";
import { requireActiveAdmin } from "@/lib/auth/dal";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: Readonly<{ children: ReactNode }>) {
  const admin = await requireActiveAdmin();

  if (!admin.ok) {
    return <AccountStatusView state={admin.state} />;
  }

  return (
    <div>
      <AdminNavTabs />
      {children}
    </div>
  );
}
