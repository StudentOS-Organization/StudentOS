import Link from "next/link";
import type { ReactNode } from "react";

import { LogoutButton } from "@/components/auth/logout-button";
import { Brand } from "@/components/dashboard/brand";
import { MobileNav } from "@/components/dashboard/mobile-nav";
import { SidebarNav } from "@/components/dashboard/sidebar-nav";
import type { Role } from "@/lib/auth/validation";

export function DashboardShell({
  children,
  userRole,
}: {
  children: ReactNode;
  userRole?: Role;
}) {
  const showAdminLink = userRole === "admin";

  return (
    <div className="flex min-h-screen">
      <a
        href="#dashboard-main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-20 focus:rounded-md focus:bg-card focus:px-3 focus:py-2"
      >
        Skip to content
      </a>

      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 overflow-y-auto border-r bg-card p-4 lg:block">
        <div className="mb-6 px-1">
          <Brand />
        </div>
        <SidebarNav showAdminLink={showAdminLink} />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 flex h-16 items-center justify-between gap-3 border-b bg-card px-4 sm:px-6">
          <div className="flex items-center gap-2">
            <MobileNav showAdminLink={showAdminLink} />
            <span className="text-sm font-semibold lg:hidden">StudentOS</span>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/" className="text-sm font-medium text-muted-foreground hover:text-foreground">
              Home
            </Link>
            <LogoutButton />
          </div>
        </header>

        <p className="border-b bg-secondary px-4 py-2 text-xs text-secondary-foreground sm:px-6">
          Preview: sample dashboard data only. Real college data and chat are coming in later phases.
        </p>

        <main id="dashboard-main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
          {children}
        </main>
      </div>
    </div>
  );
}
