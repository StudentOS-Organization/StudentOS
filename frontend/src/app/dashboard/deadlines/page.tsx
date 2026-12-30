import type { Metadata } from "next";

import { ComingSoonButton } from "@/components/dashboard/coming-soon-button";
import { DeadlineList } from "@/components/dashboard/item-lists";
import { PageHeader } from "@/components/dashboard/page-header";
import { SectionCard } from "@/components/dashboard/section-card";
import { OFFICIAL_DEADLINES, PRIVATE_DEADLINES } from "@/lib/demo-data";

export const metadata: Metadata = { title: "Deadlines" };

export default function DeadlinesPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Deadlines"
        description="Your private deadlines and official department deadlines. Official dates are set by Department Heads."
      >
        <ComingSoonButton label="Add deadline" icon="plus" />
      </PageHeader>
      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard title="Your deadlines (sample)" source="private">
          <DeadlineList deadlines={PRIVATE_DEADLINES} />
        </SectionCard>
        <SectionCard title="Department deadlines (sample)" source="official">
          <DeadlineList deadlines={OFFICIAL_DEADLINES} />
        </SectionCard>
      </div>
      <p className="text-sm text-muted-foreground">Reminders and completion tracking are coming later.</p>
    </div>
  );
}
