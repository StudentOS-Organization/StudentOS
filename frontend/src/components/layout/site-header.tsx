import Link from "next/link";

import { Container } from "@/components/layout/container";
import { MainNav } from "@/components/layout/main-nav";

export function SiteHeader() {
  return (
    <header className="border-b bg-card">
      <Container className="flex min-h-16 flex-wrap items-center justify-between gap-2 py-2">
        <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
          <span
            aria-hidden="true"
            className="grid size-8 place-items-center rounded-md bg-primary text-sm text-primary-foreground"
          >
            S
          </span>
          StudentOS
        </Link>
        <MainNav />
      </Container>
    </header>
  );
}
