import { useState } from "react";
import { Check, CalendarDays, Wallet, Undo2, Paperclip, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StageThread } from "@/components/StageThread";
import { formatBDT, formatDate, formatDateDotTime } from "@/lib/caseFormat";

// Vertical progress timeline of a case, from submission to ending.
//   done     → filled dot with a check, and when it happened
//   current  → the first stage not done yet: bigger dot + a "Current" chip
//   upcoming → hollow dot (with its hearing date, if it has one)
//
// startEvent ({ title, at }) adds a first, already-done step such as "Case Submitted".
// Stages are completed strictly in order, so the advocate (canManage) only ever
// gets "Mark complete" on the current stage and "Undo" on the latest finished one.
// threadRole turns on each stage's "Updates & files" thread:
//   "user" (client) · "advocate" · "admin" (read-only). Leave it off for a plain timeline.
export function StageStepper({
  stages,
  startEvent = null,
  canManage = false,
  busyId = null,
  onSetStatus,
  threadRole = null,
}) {
  const [openThreads, setOpenThreads] = useState({});
  const [counts, setCounts] = useState({});

  const currentIdx = stages.findIndex((s) => s.status !== "completed");
  let lastDoneIdx = -1;
  stages.forEach((s, i) => {
    if (s.status === "completed") lastDoneIdx = i;
  });

  const toggleThread = (id) => setOpenThreads((current) => ({ ...current, [id]: !current[id] }));

  return (
    <ol className="flex flex-col">
      {startEvent && (
        <li className="relative flex gap-3.5 pb-6">
          <span aria-hidden="true" className="absolute bottom-0 left-[11px] top-6 w-px bg-border" />
          <div className="relative z-10 flex h-6 w-6 shrink-0 items-center justify-center">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-ink text-paper">
              <Check className="h-3 w-3" strokeWidth={3} />
            </span>
          </div>
          <div className="min-w-0 flex-1">
            <h4 className="text-sm font-semibold text-text">{startEvent.title}</h4>
            <p className="mt-0.5 text-xs text-muted">{formatDateDotTime(startEvent.at)}</p>
          </div>
        </li>
      )}

      {stages.map((s, i) => {
        const done = s.status === "completed";
        const current = i === currentIdx;
        const isLast = i === stages.length - 1;
        const busy = busyId === s.id;
        const threadOpen = !!openThreads[s.id];
        const updateCount = counts[s.id] ?? s.update_count ?? 0;

        return (
          <li key={s.id} className="relative flex gap-3.5 pb-6 last:pb-0">
            {!isLast && (
              <span
                aria-hidden="true"
                className={`absolute bottom-0 left-[11px] top-6 w-px ${done ? "bg-ink/40" : "bg-border"}`}
              />
            )}

            <div className="relative z-10 flex h-6 w-6 shrink-0 items-center justify-center">
              {done ? (
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-ink text-paper">
                  <Check className="h-3 w-3" strokeWidth={3} />
                </span>
              ) : current ? (
                <span className="h-6 w-6 rounded-full bg-ink ring-4 ring-ink/10" />
              ) : (
                <span className="h-5 w-5 rounded-full border-2 border-ink/50 bg-paper" />
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h4 className={`text-sm ${done || current ? "font-semibold text-text" : "font-medium text-muted"}`}>
                  {s.title}
                </h4>
                {current && (
                  <span className="rounded-full bg-surface-2 px-2.5 py-0.5 text-[11px] font-semibold text-text">Current</span>
                )}
              </div>

              {done && s.completed_at ? (
                <p className="mt-0.5 text-xs text-muted">{formatDateDotTime(s.completed_at)}</p>
              ) : s.has_hearing && s.hearing_date ? (
                <p className="mt-0.5 text-xs text-muted">Hearing {formatDate(s.hearing_date)}</p>
              ) : null}

              {s.description && (
                <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-muted">{s.description}</p>
              )}

              {(s.amount > 0 || (done && s.has_hearing && s.hearing_date)) && (
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-2">
                  {done && s.has_hearing && s.hearing_date && (
                    <span className="flex items-center gap-1.5">
                      <CalendarDays className="h-3.5 w-3.5" strokeWidth={1.75} />
                      Hearing {formatDate(s.hearing_date)}
                    </span>
                  )}
                  {s.amount > 0 && (
                    <span className="flex items-center gap-1.5">
                      <Wallet className="h-3.5 w-3.5" strokeWidth={1.75} />
                      {formatBDT(s.amount)}
                    </span>
                  )}
                </div>
              )}

              {(canManage && (current || i === lastDoneIdx)) || threadRole ? (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {canManage &&
                    (current ? (
                      <Button size="sm" className="gap-1.5" disabled={busy} onClick={() => onSetStatus(s, "completed")}>
                        <Check className="h-4 w-4" strokeWidth={2} />
                        {busy ? "Saving…" : "Mark complete"}
                      </Button>
                    ) : i === lastDoneIdx ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="gap-1.5 text-muted"
                        disabled={busy}
                        onClick={() => onSetStatus(s, "pending")}
                      >
                        <Undo2 className="h-4 w-4" strokeWidth={1.75} />
                        Undo
                      </Button>
                    ) : null)}

                  {threadRole && (
                    <Button
                      size="sm"
                      variant={current || updateCount > 0 || threadOpen ? "outline" : "ghost"}
                      className={`gap-1.5 ${current || updateCount > 0 || threadOpen ? "" : "h-8 px-2.5 text-xs text-muted"}`}
                      aria-expanded={threadOpen}
                      onClick={() => toggleThread(s.id)}
                    >
                      <Paperclip className="h-4 w-4" strokeWidth={1.75} />
                      {threadRole === "user"
                        ? updateCount > 0
                          ? `Updates & files (${updateCount})`
                          : "Send update / file"
                        : updateCount > 0
                          ? `Client updates & files (${updateCount})`
                          : "Updates & files"}
                      <ChevronDown
                        className={`h-3.5 w-3.5 transition-transform ${threadOpen ? "rotate-180" : ""}`}
                        strokeWidth={1.75}
                      />
                    </Button>
                  )}
                </div>
              ) : null}

              {threadRole && threadOpen && (
                <StageThread
                  stageId={s.id}
                  viewerRole={threadRole}
                  onCount={(n) => setCounts((current) => (current[s.id] === n ? current : { ...current, [s.id]: n }))}
                />
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
