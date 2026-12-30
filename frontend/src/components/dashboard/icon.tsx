import { cn } from "@/lib/utils";

const PATHS = {
  home: "M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10",
  bookmark: "M6 3h12v18l-6-4-6 4z",
  back: "M19 12H5M11 6l-6 6 6 6",
  send: "M4 12l16-8-6 16-3-7z",
  lock: "M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3",
  building: "M4 21V5l8-2 8 2v16M3 21h18M8 9h2M14 9h2M8 13h2M14 13h2M10 21v-4h4v4",
  calendar: "M4 6h16v14H4zM4 10h16M8 3v5M16 3v5",
  menu: "M4 6h16M4 12h16M4 18h16",
  close: "M6 6l12 12M18 6L6 18",
  plus: "M12 5v14M5 12h14",
  shield: "M12 3l7 3v6c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6l7-3z",
} as const;

export type IconName = keyof typeof PATHS;

/** Decorative icon. Always pair it with visible text or an aria-label on the control. */
export function Icon({ name, className }: { name: IconName; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("size-5 shrink-0", className)}
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
