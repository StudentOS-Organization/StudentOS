import type { Metadata } from "next";

import { Container } from "@/components/layout/container";

import { BackendStatus } from "./backend-status";

export const metadata: Metadata = { title: "System status" };

export default function StatusPage() {
  return (
    <Container className="py-14">
      <h1 className="text-2xl font-semibold tracking-tight">System status</h1>
      <p className="mt-2 text-muted-foreground">Checks whether the web app can reach the StudentOS API.</p>
      <BackendStatus />
    </Container>
  );
}
