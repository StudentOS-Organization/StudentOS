import Link from "next/link";

export function Brand() {
  return (
    <Link href="/dashboard" className="flex items-center gap-2 font-semibold tracking-tight">
      <span
        aria-hidden="true"
        className="grid size-8 place-items-center rounded-md bg-primary text-sm text-primary-foreground"
      >
        S
      </span>
      StudentOS
    </Link>
  );
}
