"use client";

import { useCallback, useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { API_BASE_URL } from "@/lib/env";
import { cn } from "@/lib/utils";

type Status = "checking" | "online" | "offline";

const MESSAGES: Record<Status, { title: string; detail: string; dot: string }> = {
  checking: { title: "Checking…", detail: "Contacting the API.", dot: "bg-muted-foreground" },
  online: { title: "API is online", detail: "The health check succeeded.", dot: "bg-success" },
  offline: {
    title: "API is unreachable",
    detail: "Start the backend, then check that its address and allowed origins are correct.",
    dot: "bg-destructive",
  },
};

async function fetchHealth(): Promise<Status> {
  try {
    const response = await fetch(`${API_BASE_URL}/health`, {
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return "offline";
    const body: { status?: string } = await response.json();
    return body.status === "ok" ? "online" : "offline";
  } catch {
    return "offline";
  }
}

export function BackendStatus() {
  const [status, setStatus] = useState<Status>("checking");

  useEffect(() => {
    let cancelled = false;
    fetchHealth().then((result) => {
      if (!cancelled) setStatus(result);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const recheck = useCallback(async () => {
    setStatus("checking");
    setStatus(await fetchHealth());
  }, []);

  const { title, detail, dot } = MESSAGES[status];

  return (
    <Card className="mt-8 max-w-lg">
      <div role="status">
        <div className="flex items-center gap-3">
          <span aria-hidden="true" className={cn("size-3 rounded-full", dot)} />
          <CardTitle>{title}</CardTitle>
        </div>
        <CardDescription>{detail}</CardDescription>
      </div>
      <p className="mt-3 break-all text-xs text-muted-foreground">{API_BASE_URL}/health</p>
      <Button className="mt-5" variant="outline" onClick={recheck} disabled={status === "checking"}>
        Check again
      </Button>
    </Card>
  );
}
