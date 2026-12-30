import Link from "next/link";
import type { ReactNode } from "react";

import { AssistantSwitch } from "@/components/assistant/assistant-switch";
import { Icon } from "@/components/dashboard/icon";
import { SOURCE_STYLES, SourceBadge, type Source } from "@/components/dashboard/source";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ASSISTANTS } from "@/lib/assistants";
import { cn } from "@/lib/utils";

type Props = {
  source: Source;
  intro: string;
  examples: string[];
  /** Label of the made-up source shown in the answer layout example. */
  exampleSource: string;
  footer: ReactNode;
};

/**
 * Chat screen shared by both assistants. It is a layout only: nothing is sent
 * and no answer is generated. Each assistant passes in its own content.
 */
export function AssistantChat({ source, intro, examples, exampleSource, footer }: Props) {
  const assistant = ASSISTANTS[source];
  const inputId = `${source}-question`;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      <Link href="/dashboard" className="inline-flex items-center gap-1 self-start text-sm font-medium text-primary hover:underline">
        <Icon name="back" className="size-4" />
        Back to home
      </Link>
      <AssistantSwitch current={source} />

      <Card className={cn("flex min-h-[28rem] flex-col p-0", SOURCE_STYLES[source].border)}>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-4 sm:px-6">
          <h1 className="text-lg font-semibold tracking-tight">{assistant.name}</h1>
          <SourceBadge source={source} />
        </div>

        <div className="flex-1 space-y-6 px-4 py-6 sm:px-6">
          <p className="leading-7">{intro}</p>

          <div>
            <h2 className="text-sm font-medium text-muted-foreground">You will be able to ask things like</h2>
            <ul className="mt-2 space-y-2">
              {examples.map((example) => (
                <li key={example} className="rounded-lg bg-muted px-3 py-2 text-sm">
                  {example}
                </li>
              ))}
            </ul>
          </div>

          <figure className="rounded-lg border border-dashed p-4">
            <figcaption className="text-xs font-medium text-muted-foreground">
              Layout example, not a real answer
            </figcaption>
            <p className="mt-2 text-sm text-muted-foreground">The answer will appear here.</p>
            <p className="mt-3 text-xs">
              <span className="font-medium">Source: </span>
              {exampleSource}
            </p>
          </figure>
        </div>

        <div className="border-t px-4 py-4 sm:px-6">
          <label htmlFor={inputId} className="sr-only">
            Your question for {assistant.name}
          </label>
          <div className="flex gap-2">
            <input
              id={inputId}
              type="text"
              disabled
              placeholder="Chat is coming later"
              aria-describedby={`${inputId}-note`}
              className="h-11 min-w-0 flex-1 rounded-md border bg-muted px-3 text-sm disabled:cursor-not-allowed"
            />
            <Button size="lg" disabled className="px-4">
              <Icon name="send" className="size-4" />
              Send
            </Button>
          </div>
          <p id={`${inputId}-note`} className="mt-2 text-xs text-muted-foreground">
            This assistant cannot answer questions yet.
          </p>
        </div>
      </Card>

      <div className="text-sm text-muted-foreground">{footer}</div>
    </div>
  );
}
