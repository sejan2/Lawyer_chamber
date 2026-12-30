import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Activity, Briefcase, CalendarDays, CheckCircle2, ChevronDown, Clock3, Layers, Search } from "lucide-react";

import { Navbar } from "@/components/Navbar";
import { StageStepper } from "@/components/StageStepper";
import { useAuth } from "@/context/AuthContext";
import { overviewApi, plansApi } from "@/lib/api";
import { formatBDT, formatDate } from "@/lib/caseFormat";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState, FilterTabs, PageHeader, ProgressBar, StatCard, StatusBadge } from "@/components/ui/kit";
import { cn } from "@/lib/utils";

const POLL_MS = 30000;
// Table columns (desktop): case · people · progress · next hearing · status · chevron
const COLS = "md:grid-cols-[minmax(0,2fr)_minmax(0,1.6fr)_minmax(0,1.7fr)_110px_120px_24px]";

function ExpandedPlan({ caseId }) {
  const [plan, setPlan] = useState(undefined); // undefined = loading, null = no plan
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    plansApi
      .get(caseId)
      .then((res) => !cancelled && setPlan(res.data.plan))
      .catch((err) => !cancelled && setError(err.response?.data?.message || "Couldn't load the plan."));
    return () => {
      cancelled = true;
    };
  }, [caseId]);

  if (error) return <p className="text-sm text-admin">{error}</p>;
  if (plan === undefined) return <p className="text-sm text-muted">Loading…</p>;
  if (plan === null) return <p className="text-sm text-muted">No case plan has been sent for this case.</p>;
  return (
    <>
      {plan.note && (
        <p className="mb-5 whitespace-pre-line rounded-xl border border-border bg-surface-2/60 px-4 py-3 text-sm text-text">
          {plan.note}
        </p>
      )}
      <StageStepper stages={plan.stages} threadRole="admin" />
    </>
  );
}

// Admin → Monitoring: every case on the platform and how far along it is.
export function AdminMonitoring() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [expandedId, setExpandedId] = useState(null);

  const isAdmin = user?.role === "admin";

  useEffect(() => {
    if (!isAdmin) return;
    let cancelled = false;
    function load() {
      overviewApi
        .monitoring()
        .then((res) => !cancelled && setData(res.data))
        .catch((err) => !cancelled && setError(err.response?.data?.message || "Couldn't load monitoring."));
    }
    load();
    const id = setInterval(load, POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [isAdmin]);

  if (!isAdmin) {
    return (
      <div>
        <Navbar />
        <div className="mx-auto max-w-md px-6 py-16 text-center">
          <p className="text-text">This page is for admin accounts only.</p>
          <Link to="/login" className="mt-4 inline-block">
            <Button variant="outline">Log in</Button>
          </Link>
        </div>
      </div>
    );
  }

  const counts = data?.counts;
  const active = counts ? counts.approved + counts.in_progress : 0;
  const q = query.trim().toLowerCase();
  const visible = (data?.cases || []).filter(
    (c) =>
      (filter === "all" || c.status === filter) &&
      (!q || [c.title, c.user_name, c.advocate_name].some((v) => v?.toLowerCase().includes(q)))
  );

  return (
    <div>
      <Navbar />
      <div className="mx-auto max-w-6xl px-5 py-8 sm:px-8">
        <PageHeader icon={Activity} title="Monitoring" subtitle="Every case on the platform and how far along it is." />

        {error && (
          <p className="mt-4 rounded-lg border border-admin/30 bg-admin/10 px-3 py-2 text-sm text-admin">{error}</p>
        )}

        <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard icon={Layers} label="Total cases" value={counts?.total ?? "–"} />
          <StatCard icon={Clock3} tone="amber" label="Pending" value={counts?.pending ?? "–"} onClick={() => setFilter("pending")} active={filter === "pending"} />
          <StatCard icon={Briefcase} tone="blue" label="Active" value={counts ? active : "–"} />
          <StatCard icon={CheckCircle2} tone="green" label="Closed" value={counts?.closed ?? "–"} onClick={() => setFilter("closed")} active={filter === "closed"} />
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
          <FilterTabs
            label="Filter cases"
            value={filter}
            onChange={setFilter}
            tabs={[
              { key: "all", label: "All", count: counts?.total },
              { key: "pending", label: "Pending", count: counts?.pending },
              { key: "approved", label: "Accepted", count: counts?.approved },
              { key: "in_progress", label: "In progress", count: counts?.in_progress },
              { key: "closed", label: "Closed", count: counts?.closed },
              { key: "rejected", label: "Rejected", count: counts?.rejected },
            ]}
          />
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-2" />
            <Input
              className="h-10 bg-surface pl-9"
              placeholder="Search case, client or advocate…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>

        {!data && !error ? (
          <p className="mt-8 text-sm text-muted">Loading…</p>
        ) : visible.length === 0 ? (
          <div className="mt-4">
            <EmptyState icon={Search} title="No cases match">
              Try a different filter or search term.
            </EmptyState>
          </div>
        ) : (
          <div className="mt-4 overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
            <div className={cn("hidden gap-4 border-b border-border bg-surface-2/60 px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-muted md:grid", COLS)}>
              <span>Case</span>
              <span>Client → Advocate</span>
              <span>Progress</span>
              <span>Next hearing</span>
              <span>Status</span>
              <span />
            </div>

            {visible.map((c) => {
              const pct = c.stages_total ? Math.round((c.stages_completed / c.stages_total) * 100) : 0;
              const expanded = expandedId === c.id;
              return (
                <div key={c.id} data-case-row className="border-b border-border last:border-b-0">
                  <button
                    type="button"
                    aria-expanded={expanded}
                    onClick={() => setExpandedId(expanded ? null : c.id)}
                    className={cn(
                      "grid w-full items-center gap-x-4 gap-y-2 px-5 py-4 text-left transition-colors hover:bg-surface-2/40",
                      COLS,
                      expanded && "bg-surface-2/40"
                    )}
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-text">{c.title}</span>
                      <span className="mt-0.5 block text-xs text-muted-2">
                        Updated {formatDate(c.updated_at)}
                        {c.total_amount > 0 && ` · ${formatBDT(c.total_amount)} quoted`}
                      </span>
                    </span>
                    <span className="min-w-0 truncate text-sm text-muted">
                      {c.user_name} <span className="text-muted-2">→</span> <span className="text-text">{c.advocate_name}</span>
                    </span>
                    <span className="min-w-0">
                      {c.stages_total > 0 ? (
                        <>
                          <ProgressBar className="h-1.5" value={pct} tone={pct === 100 ? "green" : "ink"} />
                          <span className="mt-1.5 block truncate text-xs text-muted">
                            {c.stages_completed}/{c.stages_total} stages
                            {c.current_title ? ` · ${c.current_title}` : ""}
                          </span>
                        </>
                      ) : (
                        <span className="text-xs text-muted-2">No plan yet</span>
                      )}
                    </span>
                    <span className="flex items-center gap-1.5 text-xs text-muted">
                      {c.next_hearing_date ? (
                        <>
                          <CalendarDays className="h-3.5 w-3.5" strokeWidth={1.75} />
                          {formatDate(c.next_hearing_date).replace(/, \d{4}$/, "")}
                        </>
                      ) : (
                        <span className="text-muted-2">—</span>
                      )}
                    </span>
                    <span>
                      <StatusBadge status={c.status} />
                    </span>
                    <ChevronDown
                      className={cn("hidden h-4 w-4 text-muted-2 transition-transform md:block", expanded && "rotate-180")}
                      strokeWidth={1.75}
                    />
                  </button>

                  {expanded && (
                    <div className="border-t border-border bg-paper/40 px-5 py-6">
                      <ExpandedPlan caseId={c.id} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
