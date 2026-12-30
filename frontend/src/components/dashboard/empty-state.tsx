import { Icon, type IconName } from "@/components/dashboard/icon";

export function EmptyState({ icon, title, description }: { icon: IconName; title: string; description: string }) {
  return (
    <div className="rounded-xl border border-dashed bg-card px-6 py-12 text-center">
      <span className="mx-auto grid size-11 place-items-center rounded-full bg-accent text-primary">
        <Icon name={icon} />
      </span>
      <h2 className="mt-4 font-semibold">{title}</h2>
      <p className="mx-auto mt-1 max-w-md text-sm leading-6 text-muted-foreground">{description}</p>
    </div>
  );
}
