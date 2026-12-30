import { useEffect, useState } from "react";
import { ListChecks } from "lucide-react";
import { plansApi } from "@/lib/api";
import { formatBDT, formatDate } from "@/lib/caseFormat";
import { StageStepper } from "@/components/StageStepper";
import { ProgressBar } from "@/components/ui/kit";

const POLL_MS = 15000;

// Read-only view of the plan the advocate sent — what the client sees on the
// "Case Plan" tab of My Cases. Each stage has its own "Send update / file" option.
export function CasePlanView({ caseId, advocateName }) {
  const [plan, setPlan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");

    function load(first) {
      plansApi
        .get(caseId)
        .then((res) => {
          if (!cancelled) setPlan(res.data.plan);
        })
        .catch((err) => {
          if (!cancelled && first) setError(err.response?.data?.message || "Couldn't load the case plan.");
        })
        .finally(() => {
          if (!cancelled && first) setLoading(false);
        });
    }

    load(true);
    const id = setInterval(() => load(false), POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [caseId]);

  const summary = plan?.summary;
  const pct = summary?.total ? Math.round((summary.completed / summary.total) * 100) : 0;

  return (
    <div className="flex h-[640px] w-full flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
      <div className="shrink-0 border-b border-border px-5 py-4">
        <div className="flex items-center gap-3.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ink text-paper">
            <ListChecks className="h-5 w-5" strokeWidth={1.7} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold text-text">Case plan{advocateName ? ` from ${advocateName}` : ""}</p>
            {plan && <p className="mt-0.5 text-xs text-muted">Sent {formatDate(plan.sent_at)}</p>}
          </div>
          {plan && (
            <div className="shrink-0 text-right">
              <p className="text-lg font-semibold leading-tight text-text">{formatBDT(summary.total_amount)}</p>
              <p className="text-[11px] text-muted-2">total quoted</p>
            </div>
          )}
        </div>
        {plan && (
          <div className="mt-3.5">
            <div className="mb-1.5 flex items-center justify-between text-xs text-muted">
              <span>
                {summary.completed} of {summary.total} stages complete
              </span>
              <span className="font-medium text-text">{pct}%</span>
            </div>
            <ProgressBar value={pct} tone={pct === 100 ? "green" : "ink"} />
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-5 py-5">
        {loading ? (
          <p className="py-10 text-center text-sm text-muted">Loading…</p>
        ) : error ? (
          <p className="rounded-lg border border-admin/30 bg-admin/10 px-3 py-2 text-sm text-admin">{error}</p>
        ) : !plan ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-2">
              <ListChecks className="h-6 w-6 text-muted" strokeWidth={1.6} />
            </div>
            <p className="mt-4 text-sm font-semibold text-text">No plan yet</p>
            <p className="mt-1.5 max-w-xs text-xs leading-5 text-muted">
              {advocateName || "Your advocate"} will send a plan with the stages, hearing dates and fees. It will show up
              here, and you can send updates and files for each stage.
            </p>
          </div>
        ) : (
          <>
            {plan.note && (
              <p className="mb-5 whitespace-pre-line rounded-xl border border-border bg-surface-2/60 px-4 py-3 text-sm leading-relaxed text-text">
                {plan.note}
              </p>
            )}
            <StageStepper stages={plan.stages} threadRole="user" />
          </>
        )}
      </div>
    </div>
  );
}
