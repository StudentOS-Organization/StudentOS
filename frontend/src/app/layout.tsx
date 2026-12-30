import type { Metadata } from "next";
import type { ReactNode } from "react";

import { PublicChrome } from "@/components/layout/public-chrome";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";

import "./globals.css";

export const metadata: Metadata = {
  title: { default: "StudentOS", template: "%s · StudentOS" },
  description: "AI-powered college knowledge and action assistant.",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col">
        <PublicChrome header={<SiteHeader />} footer={<SiteFooter />}>
          {children}
        </PublicChrome>
      </body>
    </html>
  );
}
