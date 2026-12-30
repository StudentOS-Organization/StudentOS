import Link from "next/link";

import { Icon } from "@/components/dashboard/icon";
import { SOURCE_STYLES, SourceBadge } from "@/components/dashboard/source";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { Assistant } from "@/lib/assistants";
import { cn } from "@/lib/utils";

export function AssistantCard({ assistant }: { assistant: Assistant }) {
  const style = SOURCE_STYLES[assistant.source];

  return (
    <Card className={cn("flex h-full flex-col items-start p-6 sm:p-8", style.border)}>
      <span className={cn("grid size-12 place-items-center rounded-xl", style.tile)}>
        <Icon name={assistant.source === "private" ? "lock" : "building"} className="size-6" />
      </span>
      <h2 className="mt-5 text-xl font-semibold tracking-tight">{assistant.name}</h2>
      <p className="mt-2 flex-1 leading-7 text-muted-foreground">{assistant.summary}</p>
      <div className="mt-4">
        <SourceBadge source={assistant.source} />
      </div>
      <Link href={assistant.href} className={cn(buttonVariants({ size: "lg" }), "mt-6 w-full", style.button)}>
        {assistant.openLabel}
      </Link>
    </Card>
  );
}
