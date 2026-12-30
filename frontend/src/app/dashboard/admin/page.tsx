import type { Metadata } from "next";

import { AdminAccountsClient } from "@/components/admin/admin-accounts-client";
import { AccountStatusView } from "@/components/auth/account-status-view";
import { listAdminAccounts, listAdminDepartments } from "@/lib/admin/api";
import {
  DEFAULT_ADMIN_PAGE_SIZE,
  computePagination,
  parseAdminPageParam,
  parseAdminStatusParam,
} from "@/lib/admin/types";
import { requireActiveAdmin } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Account Management" };

export const dynamic = "force-dynamic";

type AdminPageProps = {
  searchParams: Promise<{ status?: string; page?: string }>;
};

export default async function AdminPage({ searchParams }: AdminPageProps) {
  // Independently verify active Admin authorization before reading any Admin data.
  const admin = await requireActiveAdmin();
  if (!admin.ok) {
    return <AccountStatusView state={admin.state} />;
  }

  const params = await searchParams;
  const selectedStatus = parseAdminStatusParam(params.status);
  const currentPage = parseAdminPageParam(params.page);
  const { offset } = computePagination(0, currentPage, DEFAULT_ADMIN_PAGE_SIZE);

  const [accountsResult, departmentsResult] = await Promise.all([
    listAdminAccounts({
      status: selectedStatus,
      limit: DEFAULT_ADMIN_PAGE_SIZE,
      offset,
    }),
    listAdminDepartments({ includeInactive: false }),
  ]);

  return (
    <AdminAccountsClient
      currentAdminUserId={admin.userId}
      selectedStatus={selectedStatus}
      currentPage={currentPage}
      pageSize={DEFAULT_ADMIN_PAGE_SIZE}
      accountsResult={accountsResult}
      departmentsResult={departmentsResult}
    />
  );
}
