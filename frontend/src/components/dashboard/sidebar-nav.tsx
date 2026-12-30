"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { Icon } from "@/components/dashboard/icon";
import { ADMIN_NAV_ITEM, DASHBOARD_NAV } from "@/lib/dashboard-navigation";
import { cn } from "@/lib/utils";

export function SidebarNav({
  onNavigate,
  showAdminLink = false,
}: {
  onNavigate?: () => void;
  showAdminLink?: boolean;
}) {
  const pathname = usePathname();
  const items = showAdminLink ? [...DASHBOARD_NAV, ADMIN_NAV_ITEM] : DASHBOARD_NAV;

  return (
    <nav aria-label="Dashboard">
      <ul className="space-y-1">
        {items.map(({ href, label, icon }) => {
          const active =
            pathname === href ||
            (href === "/dashboard/admin" && pathname.startsWith("/dashboard/admin/"));
          return (
            <li key={href}>
              <Link
                href={href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground",
                  active && "bg-accent text-accent-foreground",
                )}
              >
                <Icon name={icon} />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
