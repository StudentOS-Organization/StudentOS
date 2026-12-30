import type { Metadata } from "next";

import { AdminDepartmentsClient } from "@/components/admin/admin-departments-client";
import { AccountStatusView } from "@/components/auth/account-status-view";
import { listAdminDepartmentsOverview } from "@/lib/admin/api";
import { requireActiveAdmin } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Department Management" };

export const dynamic = "force-dynamic";

export default async function AdminDepartmentsPage() {
  // Independently verify active Admin authorization before reading any department data.
  const admin = await requireActiveAdmin();
  if (!admin.ok) {
    return <AccountStatusView state={admin.state} />;
  }

  const overviewResult = await listAdminDepartmentsOverview({ includeInactive: true });

  return <AdminDepartmentsClient overviewResult={overviewResult} />;
}
