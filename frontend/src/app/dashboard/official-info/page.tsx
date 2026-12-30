import type { Metadata } from "next";
import Link from "next/link";

import { UpdateList } from "@/components/dashboard/item-lists";
import { PageHeader } from "@/components/dashboard/page-header";
import { SectionCard } from "@/components/dashboard/section-card";
import { OFFICIAL_UPDATES } from "@/lib/demo-data";

export const metadata: Metadata = { title: "Official updates" };

export default function OfficialInfoPage() {
  return (
    <div className="space-y-6">
      <Link href="/dashboard/college-assistant" className="text-sm font-medium text-primary hover:underline">
        Back to College Assistant
      </Link>
      <PageHeader
        title="Official updates"
        description="Published by Department Heads and available to all students, whatever their department. Students can read it but cannot change it."
      />
      <SectionCard title="Sample updates" source="official">
        <UpdateList updates={OFFICIAL_UPDATES} />
      </SectionCard>
    </div>
  );
}
