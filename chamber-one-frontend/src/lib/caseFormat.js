// Shared helpers + copy for the case workflow (requests, plan, tracking).

export const CASE_STATUS_COPY = {
  pending: { label: "Pending", tone: "bg-brass/15 text-brass" },
  approved: { label: "Accepted", tone: "bg-advocate/15 text-advocate" },
  rejected: { label: "Rejected", tone: "bg-admin/15 text-admin" },
  in_progress: { label: "In progress", tone: "bg-client/15 text-client" },
  closed: { label: "Closed", tone: "bg-surface-2 text-muted-2" },
};

// Accepted cases — the ones that can have a plan, hearings and progress.
export const ACTIVE_STATUSES = ["approved", "in_progress"];

// Values must match the hearings table's CHECK constraint on the backend.
export const HEARING_TYPES = [
  { value: "summons", label: "Summons (সমন)" },
  { value: "document_submission", label: "Document submission (দলিল দাখিল)" },
  { value: "argument", label: "Argument (যুক্তিতর্ক)" },
  { value: "evidence", label: "Evidence (সাক্ষ্য)" },
  { value: "witness_examination", label: "Witness examination (সাক্ষী)" },
  { value: "final_argument", label: "Final argument (চূড়ান্ত যুক্তি)" },
  { value: "order", label: "Court order (আদেশ)" },
  { value: "judgment", label: "Judgment (রায়)" },
  { value: "other", label: "Other hearing" },
];

export function hearingTypeLabel(value) {
  return HEARING_TYPES.find((t) => t.value === value)?.label || value || "Hearing";
}

// The backend sends plain DATE columns as "YYYY-MM-DD" in the plan/tracking
// endpoints (parsed here as a *local* date, so no timezone off-by-one) and as
// full ISO timestamps from the older hearing endpoints.
export function parseDate(value) {
  if (!value) return null;
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split("-").map(Number);
    return new Date(y, m - 1, d);
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDate(value) {
  const date = parseDate(value);
  if (!date) return "—";
  return date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

export function formatBDT(amount) {
  return `৳ ${Number(amount || 0).toLocaleString()}`;
}

// Shared look for native <select> / <input type="date"> / <input type="number">
// so they match the Input component.
export const fieldClass =
  "h-10 rounded-lg border border-border bg-surface-2 px-3 text-sm text-text outline-none focus-visible:outline focus-visible:outline-1 focus-visible:outline-ink disabled:opacity-50";

// ── Uploads (must match the backend's multer rules) ─────────────
export const ALLOWED_UPLOAD_EXT = [".jpg", ".jpeg", ".png", ".pdf", ".doc", ".docx"];
export const MAX_UPLOAD_FILES = 5;
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

export function formatFileSize(bytes) {
  if (typeof bytes !== "number") return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// "Today" / "Tomorrow" / "In 5 days" for an upcoming date.
export function daysUntilLabel(value) {
  const date = parseDate(value);
  if (!date) return "";
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diff = Math.round((date.getTime() - today.getTime()) / 86400000);
  if (diff <= 0) return "Today";
  if (diff === 1) return "Tomorrow";
  return `In ${diff} days`;
}

export function formatDateTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
}

// Where a notification should take the person. `null` = nothing sensible to open.
export function notificationLink(notification, role) {
  const type = notification?.type || "";
  const progress = ["case_plan_sent", "case_plan_updated", "case_stage_completed", "case_stage_reopened", "stage_update_received"];

  if (progress.includes(type)) {
    if (role === "advocate") return { to: "/advocate/case-tracking", label: "View progress" };
    if (role === "admin") return { to: "/admin/monitoring", label: "Open monitoring" };
    return { to: "/cases/tracking", label: "View progress" };
  }
  if (type.startsWith("hearing")) {
    if (role === "advocate") return { to: "/advocate/hearings", label: "View hearings" };
    if (role === "admin") return { to: "/admin/hearings", label: "View hearings" };
    return { to: "/cases/hearings", label: "View hearings" };
  }
  if (role === "advocate" && (type === "case_request" || type.includes("chat"))) {
    return { to: "/advocate/case-requests", label: "Open Manage Cases" };
  }
  if (role === "user" && (type.startsWith("case") || type.includes("chat"))) {
    return { to: "/cases", label: "Open My Cases" };
  }
  return null;
}

// "Oct 25, 2025 • 10:24 AM" — used on the progress timeline.
export function formatDateDotTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const day = date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
  const time = date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  return `${day} • ${time}`;
}

// "Argument (যুক্তিতর্ক)" → "Argument" — for compact lists where the Bangla gloss won't fit.
export function hearingTypeShort(value) {
  return hearingTypeLabel(value).replace(/\s*\(.*\)\s*$/, "");
}

// The Bangla gloss on its own, if there is one ("Argument (যুক্তিতর্ক)" → "যুক্তিতর্ক").
export function hearingTypeBn(value) {
  const m = hearingTypeLabel(value).match(/\((.*)\)\s*$/);
  return m ? m[1] : "";
}

// "just now" · "12m ago" · "3h ago" · "2d ago" · then the plain date.
export function timeAgo(value) {
  const t = new Date(value).getTime();
  if (Number.isNaN(t)) return "";
  const mins = Math.round((Date.now() - t) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  if (mins < 60 * 24) return `${Math.round(mins / 60)}h ago`;
  if (mins < 60 * 24 * 7) return `${Math.round(mins / 1440)}d ago`;
  return formatDate(value);
}

// Order for case lists: what needs attention first, finished work last.
export function caseRank(status) {
  return { pending: 0, approved: 1, in_progress: 1, closed: 2, rejected: 3 }[status] ?? 4;
}
