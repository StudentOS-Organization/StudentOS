import Link from "next/link";

import { Container } from "@/components/layout/container";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <Container className="py-20">
      <h1 className="text-2xl font-semibold tracking-tight">Page not found</h1>
      <p className="mt-2 text-muted-foreground">This page does not exist.</p>
      <Link href="/" className={`${buttonVariants()} mt-6`}>
        Go to home
      </Link>
    </Container>
  );
}
