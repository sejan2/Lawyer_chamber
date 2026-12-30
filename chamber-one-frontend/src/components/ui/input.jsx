import { cn } from "@/lib/utils";

export function Input({ className, icon: Icon, endAdornment, ...props }) {
  if (!Icon && !endAdornment) {
    return (
      <input
        className={cn(
          "flex h-12 w-full rounded-lg border border-border bg-surface-2 px-3.5 text-sm text-text placeholder:text-muted-2 focus-visible:outline focus-visible:outline-1 focus-visible:outline-ink disabled:opacity-50",
          className
        )}
        {...props}
      />
    );
  }
  return (
    <div className="relative flex items-center">
      {Icon && <Icon className="pointer-events-none absolute left-3.5 h-4 w-4 text-muted-2" strokeWidth={1.75} />}
      <input
        className={cn(
          "flex h-12 w-full rounded-lg border border-border bg-surface-2 px-3.5 text-sm text-text placeholder:text-muted-2 focus-visible:outline focus-visible:outline-1 focus-visible:outline-ink disabled:opacity-50",
          Icon && "pl-10",
          endAdornment && "pr-11",
          className
        )}
        {...props}
      />
      {endAdornment && <div className="absolute right-3.5">{endAdornment}</div>}
    </div>
  );
}
