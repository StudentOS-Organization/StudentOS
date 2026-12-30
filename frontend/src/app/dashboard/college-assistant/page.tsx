import type { Metadata } from "next";
import Link from "next/link";

import { AssistantChat } from "@/components/assistant/assistant-chat";
import { DEPARTMENTS } from "@/lib/demo-data";

export const metadata: Metadata = { title: "College Assistant" };

export default function CollegeAssistantPage() {
  return (
    <AssistantChat
      source="official"
      intro="I will answer from official information published by college departments, and show where each answer came from."
      examples={[
        "When does the scholarship form close?",
        "What are the bus timings?",
        "How do I return a library book?",
      ]}
      exampleSource="Sample: scholarship form window (Scholarship department)"
      footer={
        <>
          <p>Covers {DEPARTMENTS.join(", ")}. Available to all students.</p>
          <p className="mt-1">
            <Link href="/dashboard/official-info" className="font-medium text-primary hover:underline">
              Browse official updates
            </Link>
          </p>
        </>
      }
    />
  );
}
