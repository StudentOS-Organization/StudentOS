/** Shared styling that keeps private and official information visually distinct. */
import { Icon } from "@/components/dashboard/icon";
import { Badge } from "@/components/ui/badge";

export type Source = "private" | "official";

export const SOURCE_STYLES: Record<Source, { border: string; badge: string; tile: string; button: string; label: string }> = {
  private: {
    border: "border-t-4 border-t-primary",
    badge: "border-primary/25 bg-primary/10 text-primary",
    tile: "bg-primary/10 text-primary",
    button: "bg-primary hover:bg-primary/90",
    label: "Private to you",
  },
  official: {
    border: "border-t-4 border-t-official",
    badge: "border-official/25 bg-official/10 text-official",
    tile: "bg-official/10 text-official",
    button: "bg-official hover:bg-official/90",
    label: "Official",
  },
};

export function SourceBadge({ source }: { source: Source }) {
  const style = SOURCE_STYLES[source];
  return (
    <Badge className={style.badge}>
      <Icon name={source === "private" ? "lock" : "building"} className="size-3.5" />
      {style.label}
    </Badge>
  );
}
