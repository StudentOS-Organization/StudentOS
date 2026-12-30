import Link from "next/link";

import { SOURCE_STYLES, type Source } from "@/components/dashboard/source";
import { ASSISTANTS } from "@/lib/assistants";
import { cn } from "@/lib/utils";

export function AssistantSwitch({ current }: { current: Source }) {
  return (
    <nav aria-label="Switch assistant" className="grid grid-cols-2 gap-1 rounded-lg border bg-card p-1">
      {Object.values(ASSISTANTS).map((assistant) => {
        const active = assistant.source === current;
        return (
          <Link
            key={assistant.source}
            href={assistant.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "rounded-md px-3 py-2 text-center text-sm font-medium text-muted-foreground hover:bg-accent",
              active && cn(SOURCE_STYLES[assistant.source].button, "text-primary-foreground"),
            )}
          >
            {assistant.source === "private" ? "My Assistant" : "College Assistant"}
          </Link>
        );
      })}
    </nav>
  );
}
