import type { Metadata } from "next";

import { ComingSoonButton } from "@/components/dashboard/coming-soon-button";
import { SavedItemList } from "@/components/dashboard/item-lists";
import { PageHeader } from "@/components/dashboard/page-header";
import { SectionCard } from "@/components/dashboard/section-card";
import { SAVED_ITEMS } from "@/lib/demo-data";

export const metadata: Metadata = { title: "Saved items" };

export default function MyCollectionPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Saved items"
        description="Things you save yourself. They are private: other students and Department Heads will not be able to see them."
      >
        <ComingSoonButton label="Add item" icon="plus" />
      </PageHeader>
      <SectionCard title="Sample saved items" source="private">
        <SavedItemList items={SAVED_ITEMS} />
      </SectionCard>
    </div>
  );
}
