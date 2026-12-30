import { Link } from "react-router-dom";
import { CalendarDays, FileText, ListChecks, MessageCircle, CalendarPlus, Activity } from "lucide-react";
import { resolveUploadUrl } from "@/lib/api";
import { ACTIVE_STATUSES, formatDate } from "@/lib/caseFormat";
import { Avatar, StatusBadge } from "@/components/ui/kit";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// One case in the Manage Cases (advocate) and My Cases (client) lists.
// Same card for both roles — only the person shown and the available actions differ.
export function CaseListCard({ c, role, busy = false, onAction, onOpen, selectedId, selectedTab }) {
  const isAdvocate = role === "advocate";
  const selected = selectedId === c.id;
  const accepted = ACTIVE_STATUSES.includes(c.status);
  const person = isAdvocate ? c.user_name : c.advocate_name;
  const photo = !isAdvocate ? resolveUploadUrl(c.advocate_photo) : null;
  // Highlight whichever panel tab this case currently has open.
  const variantFor = (tab) => (selected && selectedTab === tab ? "default" : "outline");
  // Closed / rejected cases have nothing to act on for the advocate.
  const hasActions = !isAdvocate || c.status === "pending" || accepted;

  return (
    <article
      data-case-card
      className={cn(
        "rounded-2xl border bg-surface p-5 shadow-sm transition-all",
        selected ? "border-ink/40 shadow-md ring-2 ring-ink/10" : "border-border hover:shadow-md"
      )}
    >
      <div className="flex items-start gap-3.5">
        <Avatar name={person} src={photo} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <h3 className="min-w-0 truncate text-base font-semibold text-text">{c.title}</h3>
            <StatusBadge status={c.status} />
          </div>
          <p className="mt-0.5 truncate text-sm text-muted">
            {isAdvocate ? "Client" : "Advocate"}: <span className="font-medium text-text">{person}</span>
            {isAdvocate && c.user_email && <span className="text-muted-2"> · {c.user_email}</span>}
          </p>
        </div>
      </div>

      {c.description && <p className="mt-3.5 line-clamp-2 text-sm leading-relaxed text-muted">{c.description}</p>}

      <div className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-2">
        <span className="flex items-center gap-1.5">
          <CalendarDays className="h-3.5 w-3.5" strokeWidth={1.75} />
          Requested {formatDate(c.created_at)}
        </span>
        {c.files?.map((f, i) => (
          <a
            key={f}
            href={resolveUploadUrl(f)}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1.5 rounded-full bg-surface-2 px-2.5 py-1 text-muted transition-colors hover:text-text"
          >
            <FileText className="h-3.5 w-3.5" strokeWidth={1.75} />
            Attachment {i + 1}
          </a>
        ))}
      </div>

      {hasActions && (
      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-4">
        {/* A request can be discussed before it's accepted, so Chat is there for pending too. */}
        {(c.status === "pending" || accepted) && (
          <Button size="sm" variant={variantFor("chat")} className="gap-1.5" onClick={() => onOpen(c, "chat")}>
            <MessageCircle className="h-4 w-4" strokeWidth={1.75} />
            Chat
          </Button>
        )}

        {isAdvocate && c.status === "pending" && (
          <>
            <Button size="sm" variant="danger" disabled={busy} onClick={() => onAction(c, "rejected")}>
              Reject
            </Button>
            <Button size="sm" className="ml-auto px-6" disabled={busy} onClick={() => onAction(c, "approved")}>
              Accept
            </Button>
          </>
        )}

        {isAdvocate && accepted && (
          <>
            <Button size="sm" variant={variantFor("plan")} className="gap-1.5" onClick={() => onOpen(c, "plan")}>
              <ListChecks className="h-4 w-4" strokeWidth={1.75} />
              Case Plan
            </Button>
            <Button size="sm" variant={variantFor("hearing")} className="gap-1.5" onClick={() => onOpen(c, "hearing")}>
              <CalendarPlus className="h-4 w-4" strokeWidth={1.75} />
              Hearing Date
            </Button>
            <Button size="sm" variant="danger" className="ml-auto" disabled={busy} onClick={() => onAction(c, "closed")}>
              Close Case
            </Button>
          </>
        )}

        {!isAdvocate && (accepted || c.status === "closed") && (
          <>
            <Button size="sm" variant={variantFor("plan")} className="gap-1.5" onClick={() => onOpen(c, "plan")}>
              <ListChecks className="h-4 w-4" strokeWidth={1.75} />
              Case Plan
            </Button>
            <Link to="/cases/tracking" className="ml-auto">
              <Button size="sm" variant="ghost" className="gap-1.5">
                <Activity className="h-4 w-4" strokeWidth={1.75} />
                Track progress
              </Button>
            </Link>
          </>
        )}

        {!isAdvocate && c.status === "pending" && (
          <p className="ml-auto text-xs text-muted-2">Waiting for {c.advocate_name} to respond</p>
        )}
        {!isAdvocate && c.status === "rejected" && (
          <p className="text-xs text-muted-2">{c.advocate_name} couldn't take this case.</p>
        )}
      </div>
      )}
    </article>
  );
}
