"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const ADMIN_TABS = [
  { href: "/dashboard/admin", label: "Accounts" },
  { href: "/dashboard/admin/departments", label: "Departments" },
] as const;

export function AdminNavTabs() {
  const pathname = usePathname();

  return (
    <nav aria-label="Admin sections" className="mb-6 flex flex-wrap gap-2 border-b pb-3">
      {ADMIN_TABS.map(({ href, label }) => {
        const active =
          href === "/dashboard/admin"
            ? pathname === "/dashboard/admin"
            : pathname === href || pathname.startsWith(`${href}/`);

        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              buttonVariants({
                variant: active ? "default" : "ghost",
                size: "sm",
              }),
            )}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
