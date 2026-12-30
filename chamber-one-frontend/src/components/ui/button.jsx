import { cn } from "@/lib/utils";

const variants = {
  default: "bg-ink text-paper hover:bg-ink-2",
  outline: "border border-border bg-paper text-text hover:bg-surface-2",
  ghost: "text-text hover:bg-surface-2",
  soft: "bg-cream text-text hover:bg-cream/70",
  // Destructive-but-secondary actions (Reject, Close Case).
  danger: "border border-admin/25 bg-surface text-admin hover:bg-admin/10",
  // Primary action on a dark surface (e.g. the dashboard banner).
  light: "bg-paper text-ink hover:bg-white",
  // Secondary action on a dark surface.
  "outline-light": "border border-paper/30 text-paper hover:bg-paper/10",
};

const sizes = {
  default: "h-11 px-5 text-sm",
  sm: "h-9 px-4 text-sm",
  lg: "h-12 px-7 text-base",
};

export function Button({ className, variant = "default", size = "default", ...props }) {
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-md font-medium tracking-wide transition-all duration-150 active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink",
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    />
  );
}
