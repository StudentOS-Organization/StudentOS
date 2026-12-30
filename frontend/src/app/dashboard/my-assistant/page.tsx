import type { Metadata } from "next";
import Link from "next/link";

import { AssistantChat } from "@/components/assistant/assistant-chat";

export const metadata: Metadata = { title: "My Personal Assistant" };

export default function MyAssistantPage() {
  return (
    <AssistantChat
      source="private"
      intro="I will help you find things in what you have saved, including dates you need to remember."
      examples={[
        "What did I save about lab submissions?",
        "Find the timetable screenshot I saved.",
        "Are there any deadlines in my saved items?",
      ]}
      exampleSource="Sample: lab submission instructions (your saved item)"
      footer={
        <p>
          Uses only your saved items.{" "}
          <Link href="/dashboard/my-collection" className="font-medium text-primary hover:underline">
            See saved items
          </Link>
        </p>
      }
    />
  );
}
