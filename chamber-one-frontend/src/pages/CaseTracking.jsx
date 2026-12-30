import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  CalendarDays,
  CheckCircle2,
  Clock3,
  FileText,
  FileStack,
  Folder,
  Hourglass,
  MapPin,
  MessageCircle,
  Scale,
} from "lucide-react";

import { Navbar } from "@/components/Navbar";
import { CaseChat } from "@/components/CaseChat";
import { StageStepper } from "@/components/StageStepper";
import { useAuth } from "@/context/AuthContext";
import { plansApi, resolveUploadUrl, trackingApi } from "@/lib/api";
import { formatDate, formatDateTime, formatFileSize, hearingTypeLabel } from "@/lib/caseFormat";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState, ProgressBar, StatCard, StatusBadge } from "@/components/ui/kit";

const POLL_MS = 20000;

// ── status helpers ──────────────────────────────────────────────

const isFinished = (c) => c.status === "closed" || (c.summary.total > 0 && c.summary.completed === c.summary.total);

// What the list and the detail header show as the case's state.
function displayStatus(c) {
  if (c.status === "closed") return { key: "closed", label: "Closed" };
  if (isFinished(c)) return { key: "completed", label: "Completed" };
  if (c.summary.total === 0) return { key: "plan_pending", label: "Plan pending" };
  return { key: "in_progress", label: "In Progress" };
}

// "Pending action" = the ball is in *your* court:
//   client   → the advocate wrote last in a stage thread (asked for something)
//   advocate → the client wrote last, or no plan has been sent yet
function pendingAction(c, role) {
  if (isFinished(c)) return null;
  if (role === "user" && c.last_update_role === "advocate") return "Reply needed";
  if (role === "advocate" && c.last_update_role === "user") return "Client replied";
  if (role === "advocate" && c.summary.total === 0) return "Send plan";
  return null;
}

function InfoRow({ icon: Icon, label, children }) {
  return (
    <div className="flex items-start gap-3.5">
      <Icon className="mt-0.5 h-5 w-5 shrink-0 text-ink" strokeWidth={1.6} />
      <div className="min-w-0">
        <p className="text-xs text-muted">{label}</p>
        <div className="mt-0.5 text-sm font-semibold text-text">{children}</div>
      </div>
    </div>
  );
}

const FILTERS = [
  { key: "all", label: "All Cases" },
  { key: "in_progress", label: "In Progress" },
  { key: "completed", label: "Completed" },
];

// "Case Tracking" in the menu — for clients and advocates alike.
//   · stats across all your cases
//   · "Your Cases" list on the left (filterable)
//   · the selected case on the right: progress timeline, advocate/client, next hearing, court
//   · below it: chat and every document shared on the case
// The advocate ticks stages off one by one; each stage has its own updates & files thread.
export function CaseTracking() {
  const { user } = useAuth();
  const role = user?.role;
  const allowed = role === "user" || role === "advocate";
  const isAdvocate = role === "advocate";

  const [cases, setCases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const [selectedId, setSelectedId] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [panel, setPanel] = useState(null); // null | "chat" | "docs"
  const [files, setFiles] = useState([]);
  const detailRef = useRef(null);

  function load(silent = false) {
    return trackingApi
      .list()
      .then((res) => setCases(res.data.cases || []))
      .catch((err) => {
        if (!silent) setError(err.response?.data?.message || "Couldn't load your cases.");
      })
      .finally(() => {
        if (!silent) setLoading(false);
      });
  }

  useEffect(() => {
    if (!allowed) {
      setLoading(false);
      return;
    }
    load();
    const id = setInterval(() => load(true), POLL_MS);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allowed]);

  const filtered = cases.filter((c) => {
    const key = displayStatus(c).key;
    if (filter === "in_progress") return key === "in_progress" || key === "plan_pending";
    if (filter === "completed") return key === "completed" || key === "closed";
    return true;
  });

  // Work that needs attention first, finished/closed last (stable within a group).
  const RANK = { in_progress: 0, plan_pending: 1, completed: 2, closed: 3 };
  const ordered = [...filtered].sort((a, b) => RANK[displayStatus(a).key] - RANK[displayStatus(b).key]);

  // Keep the selection valid: stay on the chosen case, else open the first one shown.
  const selected = ordered.find((c) => c.id === selectedId) || ordered[0] || null;
  const selectedKey = selected?.id;

  // Documents for the selected case (also refreshed when the chat/docs panel is opened).
  useEffect(() => {
    setPanel(null);
    setFiles([]);
    if (!selectedKey) return;
    let cancelled = false;
    plansApi
      .files(selectedKey)
      .then((res) => !cancelled && setFiles(res.data.files || []))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [selectedKey]);

  function togglePanel(name) {
    const next = panel === name ? null : name;
    setPanel(next);
    if (next === "docs" && selectedKey) {
      plansApi
        .files(selectedKey)
        .then((res) => setFiles(res.data.files || []))
        .catch(() => {});
    }
  }

  async function handleSetStatus(stage, status) {
    setBusyId(stage.id);
    setError("");
    try {
      await plansApi.setStageStatus(stage.id, status);
      await load(true);
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't update the stage.");
    } finally {
      setBusyId(null);
    }
  }

  if (!allowed) {
    return (
      <div>
        <Navbar />
        <div className="mx-auto max-w-md px-6 py-16 text-center">
          <p className="text-text">Case tracking is for client and advocate accounts.</p>
          <Link to="/login" className="mt-4 inline-block">
            <Button variant="outline">Log in</Button>
          </Link>
        </div>
      </div>
    );
  }

  const stats = {
    total: cases.length,
    inProgress: cases.filter((c) => !isFinished(c)).length,
    completed: cases.filter((c) => isFinished(c)).length,
    pending: cases.filter((c) => pendingAction(c, role)).length,
  };
  const otherParty = (c) => (isAdvocate ? c.user_name : c.advocate_name);

  return (
    <div>
      <Navbar />
      <div className="mx-auto max-w-6xl px-5 py-8 sm:px-8">
        <div className="flex items-center gap-3">
          <Folder className="h-8 w-8 text-ink" strokeWidth={1.7} fill="currentColor" />
          <h1 className="font-display text-3xl text-text">Case Tracking</h1>
        </div>
        <p className="mt-1.5 text-sm text-muted">
          {isAdvocate
            ? "Complete each stage as the case moves forward. Your client sees every update."
            : "Track your case status and stay updated."}
        </p>

        {error && (
          <p className="mt-4 rounded-lg border border-admin/30 bg-admin/10 px-3 py-2 text-sm text-admin">{error}</p>
        )}

        <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard plain icon={FileText} value={stats.total} label="Total Cases" />
          <StatCard plain icon={Clock3} value={stats.inProgress} label="In Progress" />
          <StatCard plain icon={CheckCircle2} value={stats.completed} label="Completed" />
          <StatCard plain icon={Hourglass} value={stats.pending} label="Pending Action" />
        </div>

        {loading ? (
          <p className="mt-10 text-sm text-muted">Loading…</p>
        ) : cases.length === 0 ? (
          <div className="mt-8">
            <EmptyState icon={Folder} title="No cases to track yet">
              {isAdvocate
                ? "Accepted cases appear here. Accept a request in Manage Cases to get started."
                : "Once an advocate accepts your request, the case appears here."}
            </EmptyState>
          </div>
        ) : (
          <div className="mt-6 grid items-start gap-6 lg:grid-cols-[372px_minmax(0,1fr)]">
            {/* ── Your Cases ─────────────────────────────── */}
            <Card className="overflow-hidden p-0 lg:sticky lg:top-6">
              <div className="flex items-center justify-between gap-3 bg-ink px-4 py-3.5 text-paper">
                <h2 className="text-sm font-semibold">Your Cases</h2>
                <select
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                  aria-label="Filter cases"
                  className="rounded-md border border-paper/25 bg-transparent px-2.5 py-1 text-xs text-paper outline-none"
                >
                  {FILTERS.map((f) => (
                    <option key={f.key} value={f.key} className="text-ink">
                      {f.label}
                    </option>
                  ))}
                </select>
              </div>

              {ordered.length === 0 ? (
                <p className="px-4 py-8 text-center text-sm text-muted">No cases in this filter.</p>
              ) : (
                <div className="max-h-[640px] overflow-y-auto">
                  {ordered.map((c) => {
                    const active = selected?.id === c.id;
                    const status = displayStatus(c);
                    const action = pendingAction(c, role);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          setSelectedId(c.id);
                          detailRef.current?.scrollIntoView?.({ block: "nearest" });
                        }}
                        aria-current={active ? "true" : undefined}
                        className={`flex w-full items-start gap-3 border-b border-border px-4 py-4 text-left transition-colors last:border-b-0 ${
                          active ? "bg-ink text-paper" : "hover:bg-surface-2/50"
                        }`}
                      >
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                            active ? "bg-paper text-ink" : "bg-ink text-paper"
                          }`}
                        >
                          <Scale className="h-[18px] w-[18px]" strokeWidth={1.6} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold">Case #{c.case_number}</span>
                          <span className={`mt-0.5 block truncate text-xs ${active ? "text-paper/75" : "text-muted"}`}>
                            {c.title}
                          </span>
                          <span
                            className={`mt-1.5 flex items-center gap-1.5 text-[11px] ${active ? "text-paper/60" : "text-muted-2"}`}
                          >
                            <CalendarDays className="h-3 w-3" strokeWidth={1.75} />
                            Filed: {formatDate(c.filed_date)}
                          </span>
                        </span>
                        <span className="flex shrink-0 flex-col items-end gap-1.5">
                          <StatusBadge status={status.key} label={status.label} onDark={active} solid />
                          {action && (
                            <span className="rounded-full bg-brass/20 px-2 py-0.5 text-[10px] font-semibold text-brass">
                              {action}
                            </span>
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </Card>

            {/* ── Selected case ──────────────────────────── */}
            <div ref={detailRef} className="min-w-0">
              {selected && (
                <>
                  <Card className="p-6">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h2 className="font-display text-2xl text-text">Case #{selected.case_number}</h2>
                        <p className="mt-1 text-sm text-muted">{selected.title}</p>
                        {selected.summary.total > 0 && (
                          <div className="mt-3 flex w-64 max-w-full items-center gap-3">
                            <ProgressBar
                              className="flex-1"
                              tone={isFinished(selected) ? "green" : "ink"}
                              value={Math.round((selected.summary.completed / selected.summary.total) * 100)}
                            />
                            <span className="text-xs font-medium text-muted">
                              {selected.summary.completed}/{selected.summary.total}
                            </span>
                          </div>
                        )}
                      </div>
                      <StatusBadge
                        status={displayStatus(selected).key}
                        label={displayStatus(selected).label}
                        solid
                        className="px-4 py-1.5 text-xs"
                      />
                    </div>

                    <div className="mt-5 grid gap-6 border-t border-border pt-5 md:grid-cols-[minmax(0,1fr)_260px]">
                      <div className="min-w-0">
                        <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold text-text">
                          <Activity className="h-4 w-4" strokeWidth={1.8} />
                          Case Progress
                        </h3>

                        {selected.plan?.note && (
                          <p className="mb-5 whitespace-pre-line rounded-lg bg-surface-2 px-3.5 py-3 text-sm leading-relaxed text-text">
                            {selected.plan.note}
                          </p>
                        )}

                        {selected.summary.total === 0 ? (
                          <>
                            <StageStepper stages={[]} startEvent={{ title: "Case Submitted", at: selected.created_at }} />
                            <div className="mt-4 rounded-lg border border-dashed border-border px-4 py-5">
                              {isAdvocate ? (
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                  <p className="text-sm text-muted">Send the client a plan to start tracking each stage here.</p>
                                  <Link to="/advocate/case-requests">
                                    <Button size="sm" variant="outline">
                                      Go to Manage Cases
                                    </Button>
                                  </Link>
                                </div>
                              ) : (
                                <p className="text-sm text-muted">
                                  Once {selected.advocate_name} sends a plan, you'll follow each stage here as it's completed.
                                </p>
                              )}
                            </div>
                          </>
                        ) : (
                          <StageStepper
                            key={selected.id}
                            stages={selected.stages}
                            startEvent={{ title: "Case Submitted", at: selected.created_at }}
                            canManage={isAdvocate && selected.status !== "closed"}
                            threadRole={role}
                            busyId={busyId}
                            onSetStatus={handleSetStatus}
                          />
                        )}
                      </div>

                      <aside className="flex flex-col gap-5 self-start rounded-xl bg-surface-2 p-5">
                        <InfoRow icon={Scale} label={isAdvocate ? "Client" : "Advocate"}>
                          {isAdvocate ? selected.user_name : `Adv. ${selected.advocate_name}`}
                        </InfoRow>
                        <InfoRow icon={CalendarDays} label="Hearing Date">
                          {selected.next_hearing_date ? (
                            <>
                              {formatDate(selected.next_hearing_date)}
                              {selected.next_hearing_type && (
                                <span className="mt-0.5 block text-xs font-normal text-muted">
                                  {hearingTypeLabel(selected.next_hearing_type)}
                                </span>
                              )}
                            </>
                          ) : (
                            <span className="font-normal text-muted">Not scheduled</span>
                          )}
                        </InfoRow>
                        <InfoRow icon={MapPin} label="Court">
                          {selected.court_name ? (
                            <>
                              {selected.court_name}
                              {selected.court_district && (
                                <span className="mt-0.5 block text-xs font-normal text-muted">{selected.court_district}</span>
                              )}
                            </>
                          ) : (
                            <span className="font-normal text-muted">Not assigned yet</span>
                          )}
                        </InfoRow>
                      </aside>
                    </div>
                  </Card>

                  {/* ── Chat + documents ─────────────────── */}
                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => togglePanel("chat")}
                      aria-expanded={panel === "chat"}
                      className="text-left"
                    >
                      <Card
                        className={`flex items-center gap-3 px-5 py-4 transition-colors hover:bg-surface-2/50 ${
                          panel === "chat" ? "border-ink/40 ring-1 ring-ink/10" : ""
                        }`}
                      >
                        <MessageCircle className="h-5 w-5 shrink-0 text-ink" strokeWidth={1.7} fill="currentColor" />
                        <span className="text-sm font-semibold text-text">
                          Chat with {isAdvocate ? "Client" : "Advocate"}
                        </span>
                      </Card>
                    </button>

                    <button
                      type="button"
                      onClick={() => togglePanel("docs")}
                      aria-expanded={panel === "docs"}
                      className="text-left"
                    >
                      <Card
                        className={`flex items-center gap-3 px-5 py-4 transition-colors hover:bg-surface-2/50 ${
                          panel === "docs" ? "border-ink/40 ring-1 ring-ink/10" : ""
                        }`}
                      >
                        <FileStack className="h-5 w-5 shrink-0 text-ink" strokeWidth={1.7} />
                        <span className="text-sm font-semibold text-text">Case Documents</span>
                        <span className="ml-auto rounded-full bg-surface-2 px-2 py-0.5 text-xs font-medium text-muted">
                          {files.length}
                        </span>
                      </Card>
                    </button>
                  </div>

                  {panel === "chat" && (
                    <div className="mt-4">
                      <CaseChat
                        key={selected.id}
                        caseId={selected.id}
                        title={`${otherParty(selected)} · ${selected.title}`}
                        disabled={false}
                      />
                    </div>
                  )}

                  {panel === "docs" && (
                    <Card className="mt-4 p-5">
                      <h3 className="text-sm font-semibold text-text">Documents shared on this case</h3>
                      {files.length === 0 ? (
                        <p className="mt-3 text-sm text-muted">
                          Nothing yet. Files sent from a stage's "Updates &amp; files" show up here.
                        </p>
                      ) : (
                        <div className="mt-3 flex flex-col gap-2">
                          {files.map((f) => (
                            <a
                              key={`${f.url}-${f.created_at}`}
                              href={resolveUploadUrl(f.url)}
                              target="_blank"
                              rel="noreferrer"
                              className="flex items-center gap-3 rounded-lg border border-border px-3.5 py-2.5 transition-colors hover:bg-surface-2/60"
                            >
                              <FileText className="h-4 w-4 shrink-0 text-muted" strokeWidth={1.75} />
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-sm font-medium text-text">{f.name}</span>
                                <span className="block truncate text-xs text-muted">
                                  {f.stage_title} · {f.sender_name} · {formatDateTime(f.created_at)}
                                </span>
                              </span>
                              {f.size != null && <span className="shrink-0 text-xs text-muted-2">{formatFileSize(f.size)}</span>}
                            </a>
                          ))}
                        </div>
                      )}
                    </Card>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
