import { Badge } from "@/components/ui/badge";
import type { Deadline, OfficialUpdate, SavedItem } from "@/lib/demo-data";

export function SavedItemList({ items }: { items: SavedItem[] }) {
  return (
    <ul className="divide-y">
      {items.map((item) => (
        <li key={item.id} className="flex items-center justify-between gap-3 py-3">
          <div className="min-w-0">
            <p className="text-sm font-medium">{item.title}</p>
            <p className="text-xs text-muted-foreground">Added: {item.added}</p>
          </div>
          <Badge>{item.type}</Badge>
        </li>
      ))}
    </ul>
  );
}

export function UpdateList({ updates }: { updates: OfficialUpdate[] }) {
  return (
    <ul className="divide-y">
      {updates.map((update) => (
        <li key={update.id} className="py-3">
          <p className="text-sm font-medium">{update.title}</p>
          <p className="mt-1 text-sm text-muted-foreground">{update.summary}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {update.department} department · {update.published}
          </p>
        </li>
      ))}
    </ul>
  );
}

export function DeadlineList({ deadlines }: { deadlines: Deadline[] }) {
  return (
    <ul className="divide-y">
      {deadlines.map((deadline) => (
        <li key={deadline.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
          <div className="min-w-0">
            <p className="text-sm font-medium">{deadline.title}</p>
            <p className="text-xs text-muted-foreground">{deadline.from}</p>
          </div>
          <Badge>{deadline.due}</Badge>
        </li>
      ))}
    </ul>
  );
}
