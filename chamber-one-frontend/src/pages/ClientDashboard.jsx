import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  Bell,
  Briefcase,
  CalendarDays,
  CheckCircle2,
  Clock3,
  ListChecks,
  Paperclip,
  Search,
} from "lucide-react";

import { Navbar } from "@/components/Navbar";
import { useAuth } from "@/context/AuthContext";
import { casesApi, notificationsApi, overviewApi, trackingApi } from "@/lib/api";
import { caseRank, daysUntilLabel, formatDate, hearingTypeShort, notificationLink, timeAgo } from "@/lib/caseFormat";
import { Button } from "@/components/ui/button";
import { DateTile, EmptyState, ProgressBar, SectionTitle, StatCard, StatusBadge } from "@/components/ui/kit";

const isFinished = (c) => c.status === "closed" || (c.summary.total > 0 && c.summary.completed === c.summary.total);

function activityIcon(type = "") {
  if (type.startsWith("hearing")) return CalendarDays;
  if (type === "stage_update_received") return Paperclip;
  if (type.includes("stage")) return CheckCircle2;
  if (type.includes("plan")) return ListChecks;
  return Bell;
}

// The client's home screen: where their cases stand, what's coming up, what's new.
export function ClientDashboard() {
  const { user } = useAuth();
  const isClient = user?.role === "user";

  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isClient) return;
    let cancelled = false;
    Promise.all([
      trackingApi.list(),
      casesApi.mine(),
      overviewApi.upcomingHearings(),
      notificationsApi.list(),
      notificationsApi.unreadCount(),
    ])
      .then(([tracking, mine, hearings, notifs, unread]) => {
        if (cancelled) return;
        setData({
          tracked: tracking.data.cases || [],
          pending: (mine.data.cases || []).filter((c) => c.status === "pending").length,
          hearings: hearings.data.hearings || [],
          notifications: (notifs.data.notifications || []).slice(0, 5),
          unread: unread.data.unread || 0,
        });
      })
      .catch((err) => !cancelled && setError(err.response?.data?.message || "Couldn't load your dashboard."));
    return () => {
      cancelled = true;
    };
  }, [isClient]);

  if (!user || !isClient) {
    const home =
      user?.role === "advocate" ? "/advocate/dashboard" : user?.role === "admin" ? "/admin/dashboard" : "/login";
    return (
      <div>
        <Navbar />
        <div className="mx-auto max-w-md px-6 py-16 text-center">
          <p className="text-text">{user ? "This dashboard is for client accounts." : "Log in to see your dashboard."}</p>
          <Link to={home} className="mt-4 inline-block">
            <Button variant="outline">{user ? "Go to your dashboard" : "Log in"}</Button>
          </Link>
        </div>
      </div>
    );
  }

  const active = data ? data.tracked.filter((c) => !isFinished(c)) : [];
  const next = data?.hearings[0];
  const firstName = user.name?.split(" ")[0] || "there";
  const casesShown = data
    ? [...data.tracked].sort((a, b) => Number(isFinished(a)) - Number(isFinished(b)) || caseRank(a.status) - caseRank(b.status)).slice(0, 4)
    : [];

  const summary = !data
    ? ""
    : [
        active.length ? `You have ${active.length} active case${active.length === 1 ? "" : "s"}.` : "You have no active cases right now.",
        next
          ? `Your next hearing is ${hearingTypeShort(next.hearing_type)} on ${formatDate(next.scheduled_date)} (${daysUntilLabel(next.scheduled_date).toLowerCase()}).`
          : "No hearings are scheduled.",
        data.pending ? `${data.pending} request${data.pending === 1 ? " is" : "s are"} waiting for an advocate.` : "",
      ]
        .filter(Boolean)
        .join(" ");

  return (
    <div>
      <Navbar />
      <div className="mx-auto max-w-6xl px-5 py-8 sm:px-8">
        {error && (
          <p className="mb-4 rounded-lg border border-admin/30 bg-admin/10 px-3 py-2 text-sm text-admin">{error}</p>
        )}

        {/* Welcome banner */}
        <section className="relative overflow-hidden rounded-3xl bg-ink px-7 py-8 text-paper shadow-lg sm:px-10 sm:py-10">
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[radial-gradient(circle_at_90%_0%,rgba(140,200,220,0.28),transparent_55%),radial-gradient(circle_at_0%_100%,rgba(255,255,255,0.10),transparent_50%)]"
          />
          <div className="relative grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.2em] text-paper/55">Dashboard</p>
              <h1 className="mt-2 font-display text-4xl leading-tight">Welcome back, {firstName}</h1>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-paper/75">
                {data ? summary : "Loading your cases…"}
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link to="/cases/tracking">
                  <Button variant="light" className="gap-2">
                    <Activity className="h-4 w-4" /> Track my cases
                  </Button>
                </Link>
                <Link to="/cases">
                  <Button variant="outline-light" className="gap-2">
                    <Briefcase className="h-4 w-4" /> My Cases
                  </Button>
                </Link>
                <a href="/#advocates">
                  <Button variant="outline-light" className="gap-2">
                    <Search className="h-4 w-4" /> Find an advocate
                  </Button>
                </a>
              </div>
            </div>

            {next && (
              <Link
                to="/cases/hearings"
                className="hidden rounded-2xl border border-paper/15 bg-paper/10 p-5 backdrop-blur transition-colors hover:bg-paper/15 lg:block"
              >
                <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-paper/60">Next hearing</p>
                <div className="mt-3 flex items-center gap-4">
                  <DateTile value={next.scheduled_date} className="bg-paper text-ink [&>span:last-child]:text-muted" />
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{hearingTypeShort(next.hearing_type)}</p>
                    <p className="truncate text-sm text-paper/70">{next.case_title}</p>
                    <p className="mt-1 text-xs font-medium text-brass-soft">{daysUntilLabel(next.scheduled_date)}</p>
                  </div>
                </div>
              </Link>
            )}
          </div>
        </section>

        {!data && !error ? (
          <p className="mt-8 text-sm text-muted">Loading…</p>
        ) : data ? (
          <>
            <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
              <StatCard icon={Briefcase} tone="blue" label="Active cases" value={active.length} />
              <StatCard icon={Clock3} tone="amber" label="Awaiting advocate" value={data.pending} hint="Requests not yet answered" />
              <StatCard icon={CalendarDays} tone="green" label="Upcoming hearings" value={data.hearings.length} />
              <StatCard icon={Bell} tone="red" label="Unread updates" value={data.unread} />
            </div>

            <div className="mt-8 grid gap-8 lg:grid-cols-2">
              <section>
                <SectionTitle title="Your cases" to="/cases/tracking" linkLabel="Track all" />
                {casesShown.length === 0 ? (
                  <EmptyState icon={Briefcase} title="No accepted cases yet">
                    Once an advocate accepts your request, its progress shows up here.
                  </EmptyState>
                ) : (
                  <div className="flex flex-col gap-3">
                    {casesShown.map((c) => {
                      const pct = c.summary.total ? Math.round((c.summary.completed / c.summary.total) * 100) : 0;
                      const done = isFinished(c);
                      return (
                        <Link
                          key={c.id}
                          to="/cases/tracking"
                          className="rounded-2xl border border-border bg-surface p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-text">{c.title}</p>
                              <p className="mt-0.5 truncate text-xs text-muted">Adv. {c.advocate_name}</p>
                            </div>
                            <StatusBadge
                              status={c.status === "closed" ? "closed" : done ? "completed" : c.summary.total === 0 ? "plan_pending" : "in_progress"}
                            />
                          </div>
                          {c.summary.total > 0 ? (
                            <>
                              <ProgressBar className="mt-3 h-1.5" value={pct} tone={done ? "green" : "ink"} />
                              <p className="mt-2 text-xs text-muted">
                                {c.summary.completed} of {c.summary.total} stages
                                {c.summary.current_stage && !done ? ` · Now: ${c.summary.current_stage.title}` : ""}
                              </p>
                            </>
                          ) : (
                            <p className="mt-2 text-xs text-muted-2">
                              {c.status === "closed" ? "This case is closed." : "Waiting for the advocate's case plan."}
                            </p>
                          )}
                        </Link>
                      );
                    })}
                  </div>
                )}
              </section>

              <section>
                <SectionTitle title="Upcoming hearings" to="/cases/hearings" linkLabel="See all" />
                {data.hearings.length === 0 ? (
                  <EmptyState icon={CalendarDays} title="No hearings scheduled">
                    When your advocate sets a hearing date, it shows up here.
                  </EmptyState>
                ) : (
                  <div className="flex flex-col gap-3">
                    {data.hearings.slice(0, 4).map((h) => (
                      <div key={h.id} className="flex items-center gap-4 rounded-2xl border border-border bg-surface p-4 shadow-sm">
                        <DateTile value={h.scheduled_date} soft />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-text">{hearingTypeShort(h.hearing_type)}</p>
                          <p className="truncate text-xs text-muted">{h.case_title}</p>
                        </div>
                        <span className="shrink-0 rounded-full bg-surface-2 px-2.5 py-1 text-xs font-medium text-text">
                          {daysUntilLabel(h.scheduled_date)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>

            <section className="mt-8">
              <SectionTitle title="Recent activity" to="/notifications" linkLabel="All notifications" />
              {data.notifications.length === 0 ? (
                <EmptyState icon={Bell} title="Nothing new yet" />
              ) : (
                <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
                  {data.notifications.map((n) => {
                    const link = notificationLink(n, "user");
                    const Icon = activityIcon(n.type);
                    return (
                      <div key={n.id} className="flex items-start gap-3.5 px-5 py-4">
                        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-ink">
                          <Icon className="h-4 w-4" strokeWidth={1.7} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-text">
                            {!n.is_read && <span className="mr-2 inline-block h-2 w-2 rounded-full bg-client align-middle" />}
                            {n.title}
                          </p>
                          {n.body && <p className="mt-0.5 truncate text-xs text-muted">{n.body}</p>}
                          <p className="mt-1 text-[11px] text-muted-2">{timeAgo(n.created_at)}</p>
                        </div>
                        {link && (
                          <Link to={link.to} className="flex shrink-0 items-center gap-1 text-xs font-medium text-ink hover:underline">
                            {link.label} <ArrowRight className="h-3 w-3" />
                          </Link>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        ) : null}
      </div>
    </div>
  );
}
