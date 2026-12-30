import Link from "next/link";
import { useId, type ReactNode } from "react";

import { SOURCE_STYLES, SourceBadge, type Source } from "@/components/dashboard/source";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type Props = {
  title: string;
  source?: Source;
  link?: { href: string; label: string };
  children: ReactNode;
};

export function SectionCard({ title, source, link, children }: Props) {
  const headingId = useId();

  return (
    <section aria-labelledby={headingId} className="min-w-0">
      <Card className={cn("flex h-full flex-col p-5", source && SOURCE_STYLES[source].border)}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id={headingId} className="font-semibold tracking-tight">
            {title}
          </h2>
          {source && <SourceBadge source={source} />}
        </div>
        <div className="mt-3 flex-1">{children}</div>
        {link && (
          <Link href={link.href} className="mt-3 self-start text-sm font-medium text-primary hover:underline">
            {link.label}
          </Link>
        )}
      </Card>
    </section>
  );
}
