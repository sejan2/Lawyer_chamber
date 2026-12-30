import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { parseDate } from "@/lib/caseFormat";

// Small, reusable building blocks so every case page looks like one product:
// PageHeader · StatCard · StatusBadge · ProgressBar · Avatar · EmptyState ·
// FilterTabs · Switch · DateTile · SectionTitle

// ── Page title block: icon tile, title, subtitle, optional actions ──
export function PageHeader({ icon: Icon, title, subtitle, actions }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="flex items-start gap-4">
        {Icon && (
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-ink text-paper shadow-sm">
            <Icon className="h-6 w-6" strokeWidth={1.6} />
          </div>
        )}
        <div>
          <h1 className="font-display text-3xl leading-tight text-text">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

// ── Stat card. `plain` = bare icon (the Case Tracking mockup), otherwise a tinted icon tile ──
const TONES = {
  neutral: "bg-surface-2 text-ink",
  ink: "bg-ink text-paper",
  blue: "bg-client/15 text-[#3a66c9]",
  green: "bg-advocate/15 text-[#23794b]",
  amber: "bg-brass/20 text-[#8a6d0b]",
  red: "bg-admin/10 text-admin",
};

export function StatCard({ icon: Icon, label, value, hint, tone = "neutral", plain = false, onClick, active = false }) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      type={onClick ? "button" : undefined}
      onClick={onClick}
      data-stat={label}
      className={cn(
        "flex w-full items-center gap-3 rounded-2xl border border-border bg-surface px-4 py-4 text-left shadow-sm sm:gap-4 sm:px-5",
        onClick && "transition-all hover:-translate-y-0.5 hover:shadow-md",
        active && "border-ink/40 ring-2 ring-ink/10"
      )}
    >
      {plain ? (
        <Icon className="h-7 w-7 shrink-0 text-ink sm:h-8 sm:w-8" strokeWidth={1.6} />
      ) : (
        <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl sm:h-11 sm:w-11", TONES[tone])}>
          <Icon className="h-5 w-5" strokeWidth={1.7} />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span data-value className="block text-2xl font-semibold leading-none tracking-tight text-text">
          {value}
        </span>
        <span className="mt-1.5 block text-sm leading-tight text-muted sm:truncate">{label}</span>
        {hint && <span className="mt-0.5 block text-xs leading-tight text-muted-2 sm:truncate">{hint}</span>}
      </span>
    </Tag>
  );
}

// ── Status badge: one look for every case/progress state ──
const STATUS = {
  pending: ["Pending", "bg-brass/15 text-[#8a6d0b]", "bg-brass"],
  approved: ["Accepted", "bg-advocate/15 text-[#23794b]", "bg-advocate"],
  in_progress: ["In Progress", "bg-client/15 text-[#2f5fc4]", "bg-client"],
  completed: ["Completed", "bg-advocate/15 text-[#23794b]", "bg-advocate"],
  plan_pending: ["Plan pending", "bg-brass/15 text-[#8a6d0b]", "bg-brass"],
  closed: ["Closed", "bg-surface-2 text-muted", "bg-muted-2"],
  rejected: ["Rejected", "bg-admin/10 text-admin", "bg-admin"],
};

// solid → the black pill from the Case Tracking mockup (In Progress only).
// onDark → for use on the selected (black) row.
export function StatusBadge({ status, label, solid = false, onDark = false, className }) {
  const [defaultLabel, tone, dot] = STATUS[status] || [status, "bg-surface-2 text-muted", "bg-muted-2"];
  const text = label || defaultLabel;
  const cls =
    onDark ? "bg-paper/15 text-paper" : solid && status === "in_progress" ? "bg-ink text-paper" : tone;
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold",
        cls,
        className
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", onDark ? "bg-paper" : solid && status === "in_progress" ? "bg-paper" : dot)} />
      {text}
    </span>
  );
}

export function ProgressBar({ value, tone = "ink", className }) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn("h-2 overflow-hidden rounded-full bg-surface-2", className)}
    >
      <div
        className={cn("h-full rounded-full transition-all duration-500", tone === "green" ? "bg-advocate" : "bg-ink")}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

const AVATAR_SIZES = { sm: "h-8 w-8 text-xs", md: "h-11 w-11 text-sm", lg: "h-14 w-14 text-base" };

export function Avatar({ name, src, size = "md", className }) {
  const initials = (name || "?")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-cream font-semibold text-ink ring-1 ring-ink/5",
        AVATAR_SIZES[size],
        className
      )}
    >
      {src ? <img src={src} alt="" className="h-full w-full object-cover" /> : initials}
    </span>
  );
}

export function EmptyState({ icon: Icon, title, children, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-surface/60 px-6 py-12 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-surface-2">
        <Icon className="h-5 w-5 text-muted" strokeWidth={1.7} />
      </div>
      <p className="mt-4 text-sm font-semibold text-text">{title}</p>
      {children && <p className="mx-auto mt-1.5 max-w-sm text-xs leading-5 text-muted">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

// ── Pill tabs / filter. tabs: [{ key, label, count? }] ──
export function FilterTabs({ tabs, value, onChange, className, label = "Filter" }) {
  return (
    <div role="tablist" aria-label={label} className={cn("inline-flex max-w-full overflow-x-auto rounded-full bg-surface-2 p-1", className)}>
      {tabs.map((t) => {
        const active = t.key === value;
        return (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(t.key)}
            className={cn(
              "flex shrink-0 items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-medium transition-all",
              active ? "bg-surface text-text shadow-sm" : "text-muted hover:text-text"
            )}
          >
            {t.label}
            {typeof t.count === "number" && (
              <span className={cn("rounded-full px-1.5 text-[11px]", active ? "bg-surface-2 text-muted" : "text-muted-2")}>
                {t.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

// ── Toggle switch (a real checkbox underneath, so it stays accessible) ──
export function Switch({ checked, onChange, disabled = false, label }) {
  return (
    <label className={cn("relative inline-flex shrink-0 items-center", disabled ? "opacity-50" : "cursor-pointer")}>
      <input
        type="checkbox"
        role="switch"
        className="peer sr-only"
        checked={checked}
        disabled={disabled}
        aria-label={label}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span className="h-6 w-11 rounded-full bg-border transition-colors peer-checked:bg-ink peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink" />
      <span className="pointer-events-none absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-surface shadow transition-transform peer-checked:translate-x-5" />
    </label>
  );
}

// ── Calendar tile: big day, small month ──
export function DateTile({ value, soft = false, className }) {
  const d = parseDate(value);
  return (
    <div
      className={cn(
        "flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-2xl",
        soft ? "bg-surface-2 text-ink" : "bg-ink text-paper",
        className
      )}
    >
      <span className="text-lg font-semibold leading-none">{d ? d.getDate() : "–"}</span>
      <span className={cn("mt-1 text-[10px] font-medium uppercase tracking-wider", soft ? "text-muted" : "text-paper/70")}>
        {d ? d.toLocaleDateString(undefined, { month: "short" }) : ""}
      </span>
    </div>
  );
}

export function SectionTitle({ title, to, linkLabel, children }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="text-sm font-semibold uppercase tracking-wider text-muted">{title}</h2>
      {to ? (
        <Link to={to} className="flex items-center gap-1 text-xs font-medium text-ink hover:underline">
          {linkLabel} <ArrowRight className="h-3 w-3" />
        </Link>
      ) : (
        children
      )}
    </div>
  );
}
