import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarClock, CalendarDays, Scale, User } from "lucide-react";

import { Navbar } from "@/components/Navbar";
import { useAuth } from "@/context/AuthContext";
import { overviewApi } from "@/lib/api";
import { daysUntilLabel, formatDate, hearingTypeBn, hearingTypeShort, parseDate } from "@/lib/caseFormat";
import { Button } from "@/components/ui/button";
import { DateTile, EmptyState, PageHeader, StatCard } from "@/components/ui/kit";
import { cn } from "@/lib/utils";

const POLL_MS = 30000;
const daysAway = (value) => {
  const d = parseDate(value);
  if (!d) return 999;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((d.getTime() - today.getTime()) / 86400000);
};

// One page for all three roles — what's scheduled, soonest first, grouped by month:
//   client → their own hearings · advocate → theirs · admin → everyone's.
export function UpcomingHearings() {
  const { user } = useAuth();
  const [hearings, setHearings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    function load(first) {
      overviewApi
        .upcomingHearings()
        .then((res) => !cancelled && setHearings(res.data.hearings || []))
        .catch((err) => {
          if (!cancelled && first) setError(err.response?.data?.message || "Couldn't load hearings.");
        })
        .finally(() => !cancelled && first && setLoading(false));
    }
    load(true);
    const id = setInterval(() => load(false), POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [user]);

  if (!user) {
    return (
      <div>
        <Navbar />
        <div className="mx-auto max-w-md px-6 py-16 text-center">
          <p className="text-text">Log in to see your hearings.</p>
          <Link to="/login" className="mt-4 inline-block">
            <Button variant="outline">Log in</Button>
          </Link>
        </div>
      </div>
    );
  }

  const trackingPath =
    user.role === "advocate" ? "/advocate/case-tracking" : user.role === "admin" ? "/admin/monitoring" : "/cases/tracking";

  // Group by "November 2026" (the list is already soonest-first).
  const groups = [];
  for (const h of hearings) {
    const d = parseDate(h.scheduled_date);
    const label = d ? d.toLocaleDateString(undefined, { month: "long", year: "numeric" }) : "Later";
    const last = groups[groups.length - 1];
    if (last && last.label === label) last.items.push(h);
    else groups.push({ label, items: [h] });
  }
  const thisWeek = hearings.filter((h) => daysAway(h.scheduled_date) <= 7).length;
  const next = hearings[0];

  return (
    <div>
      <Navbar />
      <div className="mx-auto max-w-4xl px-5 py-8 sm:px-8">
        <PageHeader
          icon={CalendarClock}
          title="Upcoming Hearings"
          subtitle={
            user.role === "admin"
              ? "Every pending hearing on the platform, soonest first."
              : "Your pending hearings, soonest first."
          }
        />

        {error && (
          <p className="mt-4 rounded-lg border border-admin/30 bg-admin/10 px-3 py-2 text-sm text-admin">{error}</p>
        )}

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatCard icon={CalendarDays} tone="blue" label="Upcoming" value={hearings.length} />
          <StatCard icon={CalendarClock} tone="amber" label="Within 7 days" value={thisWeek} />
          <StatCard
            icon={Scale}
            tone="green"
            label="Next hearing"
            value={next ? formatDate(next.scheduled_date).replace(/, \d{4}$/, "") : "None"}
            hint={next ? daysUntilLabel(next.scheduled_date) : undefined}
          />
        </div>

        {loading ? (
          <p className="mt-8 text-sm text-muted">Loading…</p>
        ) : hearings.length === 0 ? (
          <div className="mt-8">
            <EmptyState icon={CalendarDays} title="No upcoming hearings">
              {user.role === "advocate"
                ? "Add a hearing date to a plan stage, or send one from the Hearing Date tab in Manage Cases."
                : "When a hearing date is set, it will appear here."}
            </EmptyState>
          </div>
        ) : (
          <div className="mt-8 flex flex-col gap-8">
            {groups.map((g) => (
              <section key={g.label}>
                <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted">{g.label}</h2>
                <div className="flex flex-col gap-3">
                  {g.items.map((h) => {
                    const days = daysAway(h.scheduled_date);
                    const soon = daysUntilLabel(h.scheduled_date);
                    const bn = hearingTypeBn(h.hearing_type);
                    return (
                      <article
                        key={h.id}
                        className="flex items-start gap-4 rounded-2xl border border-border bg-surface p-4 shadow-sm transition-all hover:shadow-md"
                      >
                        <DateTile value={h.scheduled_date} />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-semibold text-text">{hearingTypeShort(h.hearing_type)}</h3>
                            {bn && <span className="text-sm text-muted-2">{bn}</span>}
                            <span
                              className={cn(
                                "rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                                days <= 1 ? "bg-admin/10 text-admin" : days <= 7 ? "bg-brass/20 text-[#8a6d0b]" : "bg-surface-2 text-muted"
                              )}
                            >
                              {soon}
                            </span>
                          </div>
                          <p className="mt-0.5 text-sm text-text">{h.case_title}</p>
                          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                            <span className="flex items-center gap-1.5">
                              <CalendarDays className="h-3.5 w-3.5" strokeWidth={1.75} />
                              {formatDate(h.scheduled_date)}
                            </span>
                            {user.role !== "user" && (
                              <span className="flex items-center gap-1.5">
                                <User className="h-3.5 w-3.5" strokeWidth={1.75} />
                                Client: {h.client_name}
                              </span>
                            )}
                            {user.role !== "advocate" && (
                              <span className="flex items-center gap-1.5">
                                <Scale className="h-3.5 w-3.5" strokeWidth={1.75} />
                                Advocate: {h.advocate_name}
                              </span>
                            )}
                          </div>
                          {h.court_note && (
                            <p className="mt-2.5 rounded-lg bg-surface-2/70 px-3 py-2 text-xs leading-relaxed text-muted">
                              {h.court_note}
                            </p>
                          )}
                        </div>
                        <Link to={trackingPath} className="shrink-0 text-xs font-medium text-ink hover:underline">
                          Progress →
                        </Link>
                      </article>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
