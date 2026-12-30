import { Icon, type IconName } from "@/components/dashboard/icon";
import { Button } from "@/components/ui/button";

/** A clearly disabled action. The visible text says why it cannot be used. */
export function ComingSoonButton({ label, icon }: { label: string; icon?: IconName }) {
  return (
    <Button variant="outline" disabled>
      {icon && <Icon name={icon} className="size-4" />}
      {label} (coming later)
    </Button>
  );
}
