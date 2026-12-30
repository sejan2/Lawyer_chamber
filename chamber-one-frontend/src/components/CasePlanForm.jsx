import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Activity, CalendarDays, ListChecks, Lock, Send } from "lucide-react";
import { plansApi } from "@/lib/api";
import { fieldClass, formatBDT, formatDate } from "@/lib/caseFormat";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/kit";
import { cn } from "@/lib/utils";

// One row per catalog stage (filing → case ending). `selected` rows make up the plan.
function buildRows(catalog, plan) {
  const byKey = new Map((plan?.stages || []).map((s) => [s.stage_key, s]));
  return catalog.map((c) => {
    const s = byKey.get(c.key);
    if (s) {
      return {
        key: c.key,
        selected: true,
        id: s.id,
        title: s.title,
        description: s.description || "",
        has_hearing: !!s.has_hearing,
        hearing_date: s.hearing_date || "",
        amount: s.amount ? String(s.amount) : "",
        locked: s.status === "completed",
      };
    }
    return {
      key: c.key,
      selected: false,
      id: null,
      title: c.label,
      description: "",
      has_hearing: false,
      hearing_date: "",
      amount: "",
      locked: false,
    };
  });
}

// Advocate-only. After accepting a case, build the plan the client receives:
// pick the stages, edit their text, and for each one choose whether it has a
// hearing date and what it costs in BDT.
export function CasePlanForm({ caseId, clientName }) {
  const [catalog, setCatalog] = useState([]);
  const [rows, setRows] = useState([]);
  const [note, setNote] = useState("");
  const [sentAt, setSentAt] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    setSuccess("");
    Promise.all([plansApi.catalog(), plansApi.get(caseId)])
      .then(([cat, planRes]) => {
        if (cancelled) return;
        const list = cat.data.stages || [];
        const plan = planRes.data.plan;
        setCatalog(list);
        setRows(buildRows(list, plan));
        setNote(plan?.note || "");
        setSentAt(plan?.sent_at || null);
      })
      .catch((err) => {
        if (!cancelled) setError(err.response?.data?.message || "Couldn't load the case plan.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [caseId]);

  function patch(key, changes) {
    setSuccess("");
    setRows((current) => current.map((r) => (r.key === key ? { ...r, ...changes } : r)));
  }

  const chosen = rows.filter((r) => r.selected);
  const total = chosen.reduce((sum, r) => sum + (Number(r.amount) || 0), 0);
  const hearings = chosen.filter((r) => r.has_hearing).length;

  async function handleSend() {
    setError("");
    setSuccess("");

    if (chosen.length === 0) return setError("Select at least one stage.");
    for (const r of chosen) {
      if (!r.title.trim()) return setError("Every selected stage needs a title.");
      if (r.has_hearing && !r.hearing_date)
        return setError(`Pick a hearing date for "${r.title}", or turn its hearing off.`);
      if (r.amount !== "" && (!Number.isFinite(Number(r.amount)) || Number(r.amount) < 0))
        return setError(`The amount for "${r.title}" must be a number, 0 or more.`);
    }

    setSaving(true);
    try {
      const res = await plansApi.save(caseId, {
        note: note.trim(),
        stages: chosen.map((r) => ({
          id: r.id || undefined,
          stage_key: r.key,
          title: r.title.trim(),
          description: r.description.trim(),
          has_hearing: r.has_hearing,
          hearing_date: r.has_hearing ? r.hearing_date : null,
          amount: r.amount === "" ? 0 : Number(r.amount),
        })),
      });
      const plan = res.data.plan;
      setRows(buildRows(catalog, plan));
      setSentAt(plan.sent_at);
      setSuccess(`Plan sent to ${clientName || "the client"}.`);
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't send the plan.");
    } finally {
      setSaving(false);
    }
  }

  function selectAll(on) {
    setSuccess("");
    setRows((current) => current.map((r) => (r.locked ? r : { ...r, selected: on })));
  }

  return (
    <div className="flex h-[640px] w-full flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
      {/* Header */}
      <div className="flex shrink-0 items-center gap-3.5 border-b border-border px-5 py-4">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ink text-paper">
          <ListChecks className="h-5 w-5" strokeWidth={1.7} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold text-text">Case plan for {clientName || "client"}</p>
          <p className="mt-0.5 text-xs text-muted">
            {sentAt
              ? `Last sent ${formatDate(sentAt)}. You can edit and send it again at any time.`
              : "Choose the stages, then add a hearing date and fee where needed."}
          </p>
        </div>
        {sentAt && (
          <Link
            to="/advocate/case-tracking"
            className="hidden shrink-0 items-center gap-1.5 rounded-full bg-surface-2 px-3 py-1.5 text-xs font-medium text-text transition-colors hover:bg-border sm:flex"
          >
            <Activity className="h-3.5 w-3.5" strokeWidth={1.75} />
            Track progress &amp; client files
          </Link>
        )}
      </div>

      {/* Body */}
      <div className="flex-1 space-y-4 overflow-y-auto bg-paper/50 px-5 py-5">
        {loading ? (
          <p className="py-10 text-center text-sm text-muted">Loading…</p>
        ) : (
          <>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-text">Message to client</label>
              <Textarea
                rows={2}
                className="bg-surface"
                value={note}
                onChange={(e) => {
                  setNote(e.target.value);
                  setSuccess("");
                }}
                placeholder="Optional. A short note to go with the plan"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <p className="whitespace-nowrap text-xs font-semibold uppercase tracking-wider text-muted">
                Stages · filing to ending{" "}
                <span className="ml-1 rounded-full bg-surface-2 px-2 py-0.5 normal-case tracking-normal text-muted">
                  {chosen.length} of {rows.length}
                </span>
              </p>
              <div className="flex items-center gap-1 text-xs">
                <button type="button" onClick={() => selectAll(true)} className="whitespace-nowrap rounded-md px-2 py-1 font-medium text-ink hover:bg-surface-2">
                  Select all
                </button>
                <button type="button" onClick={() => selectAll(false)} className="rounded-md px-2 py-1 font-medium text-muted hover:bg-surface-2">
                  Clear
                </button>
              </div>
            </div>

            <div className="space-y-3">
              {rows.map((r, index) => {
                const meta = catalog[index];
                return (
                  <div
                    key={r.key}
                    className={cn(
                      "rounded-xl border bg-surface transition-all",
                      r.selected ? "border-ink/25 shadow-sm" : "border-border"
                    )}
                  >
                    <div className="flex items-center gap-3 px-4 py-3">
                      <span
                        className={cn(
                          "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                          r.selected ? "bg-ink text-paper" : "bg-surface-2 text-muted"
                        )}
                      >
                        {index + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className={cn("truncate text-sm font-semibold", r.selected ? "text-text" : "text-muted")}>
                          {meta.label}
                        </p>
                        <p className="truncate text-xs text-muted-2">{meta.bn}</p>
                      </div>
                      {r.locked && (
                        <span className="flex shrink-0 items-center gap-1 rounded-full bg-advocate/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#23794b]">
                          <Lock className="h-3 w-3" strokeWidth={2} />
                          <span className="hidden sm:inline">Completed</span>
                        </span>
                      )}
                      <Switch
                        checked={r.selected}
                        disabled={r.locked}
                        label={`Include ${meta.label}`}
                        onChange={(on) => patch(r.key, { selected: on })}
                      />
                    </div>

                    {r.selected && (
                      <div className="space-y-3 border-t border-border bg-surface-2/50 px-4 py-4">
                        <div>
                          <label className="mb-1 block text-xs font-medium text-muted">Title</label>
                          <Input
                            className="h-10 bg-surface"
                            value={r.title}
                            disabled={r.locked}
                            onChange={(e) => patch(r.key, { title: e.target.value })}
                            placeholder="Stage title"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-medium text-muted">What the client will see</label>
                          <Textarea
                            rows={2}
                            className="bg-surface"
                            value={r.description}
                            disabled={r.locked}
                            onChange={(e) => patch(r.key, { description: e.target.value })}
                            placeholder="What happens in this stage?"
                          />
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                          <div>
                            <div className="mb-1 flex items-center justify-between">
                              <label className="flex items-center gap-1.5 text-xs font-medium text-muted">
                                <CalendarDays className="h-3.5 w-3.5" strokeWidth={1.75} />
                                Hearing date
                              </label>
                              <Switch
                                checked={r.has_hearing}
                                disabled={r.locked}
                                label="Has a hearing date"
                                onChange={(on) => patch(r.key, { has_hearing: on })}
                              />
                            </div>
                            {r.has_hearing ? (
                              <input
                                type="date"
                                aria-label={`Hearing date for ${r.title}`}
                                value={r.hearing_date}
                                disabled={r.locked}
                                onChange={(e) => patch(r.key, { hearing_date: e.target.value })}
                                className={cn(fieldClass, "w-full bg-surface")}
                              />
                            ) : (
                              <p className="flex h-10 items-center rounded-lg border border-dashed border-border px-3 text-xs text-muted-2">
                                No hearing in this stage
                              </p>
                            )}
                          </div>

                          <div>
                            <label className="mb-1 block text-xs font-medium text-muted">Fee (BDT)</label>
                            <div className="relative">
                              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-medium text-muted">
                                ৳
                              </span>
                              <input
                                type="number"
                                min="0"
                                step="any"
                                inputMode="decimal"
                                aria-label={`Fee for ${r.title}`}
                                value={r.amount}
                                disabled={r.locked}
                                onChange={(e) => patch(r.key, { amount: e.target.value })}
                                placeholder="0"
                                className={cn(fieldClass, "w-full bg-surface pl-7")}
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Footer */}
      <div className="shrink-0 border-t border-border bg-surface px-5 py-3.5">
        {error && (
          <p className="mb-3 rounded-lg border border-admin/30 bg-admin/10 px-3 py-2 text-sm text-admin">{error}</p>
        )}
        {success && (
          <p className="mb-3 rounded-lg border border-advocate/30 bg-advocate/10 px-3 py-2 text-sm text-[#23794b]">
            {success}
          </p>
        )}
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-xs text-muted">
              {chosen.length} stage{chosen.length === 1 ? "" : "s"}
              {hearings > 0 && ` · ${hearings} hearing${hearings === 1 ? "" : "s"}`}
            </p>
            <p className="text-lg font-semibold leading-tight text-text">{formatBDT(total)}</p>
          </div>
          <Button className="shrink-0 gap-2 whitespace-nowrap" disabled={saving || loading} onClick={handleSend}>
            <Send className="h-4 w-4" />
            {saving ? "Sending…" : sentAt ? "Update & resend" : "Send to client"}
          </Button>
        </div>
      </div>
    </div>
  );
}
