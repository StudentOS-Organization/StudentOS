"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

type Props = { header: ReactNode; footer: ReactNode; children: ReactNode };

/** Public pages get the site header and footer. The dashboard brings its own layout. */
export function PublicChrome({ header, footer, children }: Props) {
  const pathname = usePathname();
  if (pathname === "/dashboard" || pathname.startsWith("/dashboard/")) return children;

  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:rounded-md focus:bg-card focus:px-3 focus:py-2"
      >
        Skip to content
      </a>
      {header}
      <main id="main" className="flex-1">
        {children}
      </main>
      {footer}
    </>
  );
}
