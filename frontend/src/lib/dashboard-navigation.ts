import type { IconName } from "@/components/dashboard/icon";

export type DashboardNavItem = { href: string; label: string; icon: IconName };

export const DASHBOARD_NAV: ReadonlyArray<DashboardNavItem> = [
  { href: "/dashboard", label: "Home", icon: "home" },
  { href: "/dashboard/my-assistant", label: "My Assistant", icon: "lock" },
  { href: "/dashboard/college-assistant", label: "College Assistant", icon: "building" },
  { href: "/dashboard/my-collection", label: "Saved items", icon: "bookmark" },
  { href: "/dashboard/deadlines", label: "Deadlines", icon: "calendar" },
];

/** Shown in navigation only for verified active Admins. Never a security boundary by itself. */
export const ADMIN_NAV_ITEM: DashboardNavItem = {
  href: "/dashboard/admin",
  label: "Admin",
  icon: "shield",
};
