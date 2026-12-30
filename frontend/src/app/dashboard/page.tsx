import type { Metadata } from "next";
import Link from "next/link";

import { AssistantCard } from "@/components/assistant/assistant-card";
import { Icon, type IconName } from "@/components/dashboard/icon";
import { ASSISTANTS } from "@/lib/assistants";
import { PRIVATE_DEADLINES, SAVED_ITEMS } from "@/lib/demo-data";

export const metadata: Metadata = { title: "Home" };

const nextDeadline = PRIVATE_DEADLINES[0];

const SHORTCUTS: ReadonlyArray<{ href: string; title: string; detail: string; icon: IconName }> = [
  {
    href: "/dashboard/my-collection",
    title: "Saved items",
    detail: `${SAVED_ITEMS.length} sample items`,
    icon: "bookmark",
  },
  {
    href: "/dashboard/deadlines",
    title: "Deadlines",
    detail: `${nextDeadline.title} · ${nextDeadline.due}`,
    icon: "calendar",
  },
];

export default function DashboardPage() {
  return (
    <div className="mx-auto max-w-4xl py-2 sm:py-6">
      <h1 className="text-center text-2xl font-semibold tracking-tight sm:text-3xl">What do you need help with?</h1>
      <p className="mt-2 text-center text-muted-foreground">Choose an assistant.</p>

      <ul className="mt-8 grid gap-5 md:grid-cols-2">
        {Object.values(ASSISTANTS).map((assistant) => (
          <li key={assistant.source}>
            <AssistantCard assistant={assistant} />
          </li>
        ))}
      </ul>

      <ul className="mt-10 grid gap-3 sm:grid-cols-2">
        {SHORTCUTS.map((shortcut) => (
          <li key={shortcut.href}>
            <Link href={shortcut.href} className="flex h-full items-center gap-3 rounded-lg border px-4 py-3 hover:bg-accent">
              <Icon name={shortcut.icon} className="text-muted-foreground" />
              <span className="min-w-0">
                <span className="block text-sm font-medium">{shortcut.title}</span>
                <span className="block text-xs text-muted-foreground">{shortcut.detail}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
