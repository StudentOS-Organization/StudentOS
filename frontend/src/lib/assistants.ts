import type { Source } from "@/components/dashboard/source";

export type Assistant = {
  source: Source;
  name: string;
  href: string;
  summary: string;
  openLabel: string;
};

/** The two assistants never share information: one is private, the other official. */
export const ASSISTANTS: Record<Source, Assistant> = {
  private: {
    source: "private",
    name: "My Personal Assistant",
    href: "/dashboard/my-assistant",
    summary: "Ask about the messages, files and screenshots you have saved. Only your own items are used.",
    openLabel: "Open My Assistant",
  },
  official: {
    source: "official",
    name: "College Assistant",
    href: "/dashboard/college-assistant",
    summary: "Ask about official notices from every college department, with the source of each answer.",
    openLabel: "Open College Assistant",
  },
};
