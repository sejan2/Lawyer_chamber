import { cn } from "@/lib/utils";

export function Textarea({ className, ...props }) {
  return (
    <textarea
      className={cn(
        "flex w-full rounded-lg border border-border bg-surface-2 px-3.5 py-2.5 text-sm text-text placeholder:text-muted-2 focus-visible:outline focus-visible:outline-1 focus-visible:outline-ink disabled:opacity-50",
        className
      )}
      {...props}
    />
  );
}
