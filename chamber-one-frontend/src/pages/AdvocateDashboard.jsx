import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Inbox,
  CheckCircle2,
  Clock3,
  Archive,
  CalendarClock,
  ArrowRight,
  BriefcaseBusiness,
  ShieldCheck,
  ChevronRight,
  Sparkles,
  UserRound,
} from "lucide-react";

import { Navbar } from "@/components/Navbar";
import { DashboardShell } from "@/components/DashboardShell";
import { useAuth } from "@/context/AuthContext";
import { advocateApi } from "@/lib/api";
import { Button } from "@/components/ui/button";

const statCards = [
  {
    key: "pending",
    label: "Pending Requests",
    description: "Awaiting your response",
    icon: Inbox,
    accent: "text-brass",
    background: "bg-brass/10",
  },
  {
    key: "approved",
    label: "Accepted Cases",
    description: "Cases you've accepted",
    icon: CheckCircle2,
    accent: "text-advocate",
    background: "bg-advocate/10",
  },
  {
    key: "in_progress",
    label: "In Progress",
    description: "Currently active",
    icon: Clock3,
    accent: "text-ink",
    background: "bg-ink/10",
  },
  {
    key: "closed",
    label: "Closed Cases",
    description: "Completed cases",
    icon: Archive,
    accent: "text-muted",
    background: "bg-surface-2",
  },
];

const hearingTypeLabel = {
  summons: "Summons",
  document_submission: "Document Submission",
  argument: "Argument",
  evidence: "Evidence",
  witness_examination: "Witness Examination",
  final_argument: "Final Argument",
  order: "Order",
  judgment: "Judgment",
  other: "Hearing",
};

function formatHearingDate(date) {
  const value = new Date(date);

  if (Number.isNaN(value.getTime())) {
    return {
      day: "--",
      month: "---",
      full: "Date unavailable",
    };
  }

  return {
    day: value.toLocaleDateString(undefined, {
      day: "2-digit",
    }),
    month: value.toLocaleDateString(undefined, {
      month: "short",
    }),
    full: value.toLocaleDateString(undefined, {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
    }),
  };
}

function formatTime(date) {
  const value = new Date(date);

  if (Number.isNaN(value.getTime())) return "";

  return value.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
}

export function AdvocateDashboard() {
  const { user } = useAuth();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (user?.role !== "advocate") {
      setLoading(false);
      return;
    }

    advocateApi
      .getDashboard()
      .then((res) => setData(res.data))
      .catch(() => setError("Couldn't load your dashboard."))
      .finally(() => setLoading(false));
  }, [user]);

  if (!user || user.role !== "advocate") {
    return (
      <div>
        <Navbar />

        <div className="mx-auto max-w-md px-6 py-20 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-border bg-surface-2 shadow-sm">
            <ShieldCheck
              className="h-6 w-6 text-muted"
              strokeWidth={1.6}
            />
          </div>

          <h2 className="mt-5 text-lg font-semibold text-text">
            Advocate access required
          </h2>

          <p className="mt-2 text-sm leading-6 text-muted">
            This dashboard is available only for advocate accounts.
          </p>

          <Link to="/login" className="mt-6 inline-block">
            <Button className="gap-2 rounded-xl px-5 shadow-sm">
              Log in
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  const firstName = user.name?.split(" ")[0] || "Advocate";

  return (
    <DashboardShell>
      <div className="w-full px-5 py-7 sm:px-8 lg:px-10">
        <div className="mx-auto max-w-7xl">
          {/* Header */}
          <div className="relative overflow-hidden rounded-2xl border border-border bg-paper shadow-sm">
            <div className="absolute right-0 top-0 h-32 w-32 rounded-full bg-advocate/5 blur-3xl" />
            <div className="absolute bottom-0 left-1/3 h-20 w-40 rounded-full bg-brass/5 blur-3xl" />

            <div className="relative flex flex-col justify-between gap-6 p-6 sm:p-8 lg:flex-row lg:items-center">
              <div>
                <div className="mb-3 flex items-center gap-2 text-xs font-medium text-muted">
                  <span>Dashboard</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                  <span className="text-ink">Advocate Workspace</span>
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-ink text-paper shadow-sm">
                    <Sparkles
                      className="h-5 w-5"
                      strokeWidth={1.7}
                    />
                  </div>

                  <div>
                    <h1 className="font-display text-2xl text-text sm:text-3xl">
                      Welcome back, {firstName}
                    </h1>

                    <p className="mt-1 text-sm text-muted">
                      Here's what's happening with your practice.
                    </p>
                  </div>
                </div>
              </div>

              <Link to="/advocate/profile">
                <Button
                  variant="outline"
                  className="group w-full gap-2 rounded-xl border-border bg-paper px-5 shadow-sm transition-all hover:border-ink/40 hover:bg-surface-2 lg:w-auto"
                >
                  <UserRound className="h-4 w-4" />
                  My Profile
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </Button>
              </Link>
            </div>
          </div>

          {/* Error */}
          {error && (
            <div className="mt-5 flex items-center gap-3 rounded-xl border border-admin/30 bg-admin/10 px-4 py-3.5">
              <div className="h-2 w-2 shrink-0 rounded-full bg-admin" />
              <p className="text-sm text-admin">{error}</p>
            </div>
          )}

          {loading ? (
            <div className="py-20 text-center">
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-surface-2">
                <Clock3 className="h-4 w-4 animate-pulse text-muted" />
              </div>
              <p className="mt-3 text-sm text-muted">
                Loading your workspace…
              </p>
            </div>
          ) : (
            <>
              {/* Stats */}
              <section className="mt-7">
                <div className="mb-4 flex items-end justify-between">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-muted-2">
                      Overview
                    </p>
                    <h2 className="mt-1 text-lg font-semibold text-text">
                      Case activity
                    </h2>
                  </div>

                  <Link
                    to="/advocate/case-requests"
                    className="group hidden items-center gap-1.5 text-xs font-semibold text-ink sm:flex"
                  >
                    Manage cases
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  {statCards.map(
                    ({
                      key,
                      label,
                      description,
                      icon: Icon,
                      accent,
                      background,
                    }) => {
                      const count =
                        data?.case_counts?.[key] ?? 0;

                      return (
                        <div
                          key={key}
                          className="group relative overflow-hidden rounded-2xl border border-border bg-paper p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-ink/20 hover:shadow-md"
                        >
                          <div className="flex items-start justify-between">
                            <div
                              className={`flex h-11 w-11 items-center justify-center rounded-xl ${background}`}
                            >
                              <Icon
                                className={`h-5 w-5 ${accent}`}
                                strokeWidth={1.7}
                              />
                            </div>

                            <span className="text-3xl font-semibold tracking-tight text-text">
                              {count}
                            </span>
                          </div>

                          <div className="mt-5">
                            <p className="text-sm font-semibold text-text">
                              {label}
                            </p>
                            <p className="mt-1 text-xs text-muted">
                              {description}
                            </p>
                          </div>

                          <div className="absolute -bottom-8 -right-8 h-20 w-20 rounded-full bg-ink/[0.02] transition-transform duration-300 group-hover:scale-125" />
                        </div>
                      );
                    }
                  )}
                </div>
              </section>

              {/* Hearings */}
              <section className="mt-9">
                <div className="flex items-center justify-between border-b border-border pb-4">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-muted-2">
                      Schedule
                    </p>

                    <h2 className="mt-1 text-lg font-semibold text-text">
                      Upcoming hearings
                    </h2>

                    <p className="mt-1 text-xs text-muted">
                      Your upcoming court activities and appointments.
                    </p>
                  </div>

                  <div className="hidden h-10 w-10 items-center justify-center rounded-xl bg-surface-2 sm:flex">
                    <CalendarClock
                      className="h-5 w-5 text-ink"
                      strokeWidth={1.7}
                    />
                  </div>
                </div>

                {data?.upcoming_hearings?.length > 0 ? (
                  <div className="mt-4 overflow-hidden rounded-2xl border border-border bg-paper shadow-sm">
                    {data.upcoming_hearings.map((h, index) => {
                      const date = formatHearingDate(
                        h.scheduled_date
                      );

                      return (
                        <div
                          key={h.id}
                          className={`group flex flex-col gap-4 p-5 transition-colors hover:bg-surface-2/40 sm:flex-row sm:items-center ${
                            index !==
                            data.upcoming_hearings.length - 1
                              ? "border-b border-border"
                              : ""
                          }`}
                        >
                          <div className="flex shrink-0 items-center gap-4 sm:w-28 sm:flex-col sm:gap-1 sm:border-r sm:border-border sm:pr-5">
                            <div className="flex h-12 w-12 flex-col items-center justify-center rounded-xl bg-ink text-paper shadow-sm">
                              <span className="text-base font-semibold leading-none">
                                {date.day}
                              </span>
                              <span className="mt-1 text-[9px] font-bold uppercase tracking-wider text-paper/70">
                                {date.month}
                              </span>
                            </div>

                            <span className="text-xs font-medium text-muted sm:mt-1">
                              {formatTime(h.scheduled_date)}
                            </span>
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="truncate text-sm font-semibold text-text">
                                {h.case_title}
                              </h3>

                              <span className="rounded-full border border-border bg-surface-2 px-2.5 py-1 text-[10px] font-semibold text-muted">
                                {hearingTypeLabel[
                                  h.hearing_type
                                ] || h.hearing_type}
                              </span>
                            </div>

                            <p className="mt-1.5 text-sm text-muted">
                              Client:{" "}
                              <span className="font-medium text-text">
                                {h.client_name}
                              </span>
                            </p>

                            <p className="mt-1 text-xs text-muted-2">
                              {date.full}
                            </p>
                          </div>

                          <div className="flex items-center gap-2 self-end sm:self-auto">
                            <Link
                              to="/advocate/case-requests"
                              className="flex h-9 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-semibold text-text transition-all hover:border-ink/30 hover:bg-surface-2"
                            >
                              View
                              <ArrowRight className="h-3.5 w-3.5" />
                            </Link>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="mt-4 rounded-2xl border border-dashed border-border bg-paper px-6 py-14 text-center">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-surface-2">
                      <CalendarClock
                        className="h-5 w-5 text-muted"
                        strokeWidth={1.7}
                      />
                    </div>

                    <p className="mt-4 text-sm font-semibold text-text">
                      No upcoming hearings
                    </p>

                    <p className="mx-auto mt-1 max-w-sm text-xs leading-5 text-muted">
                      You currently don't have any hearings scheduled.
                    </p>
                  </div>
                )}
              </section>

              {/* Bottom CTA */}
              <section className="relative mt-8 overflow-hidden rounded-2xl bg-ink text-paper shadow-md">
                <div className="absolute -right-12 -top-16 h-40 w-40 rounded-full bg-paper/5 blur-2xl" />

                <div className="relative flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-7">
                  <div className="flex items-start gap-4">
                    <div className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-paper/10 bg-paper/10 sm:flex">
                      <BriefcaseBusiness
                        className="h-5 w-5 text-paper"
                        strokeWidth={1.7}
                      />
                    </div>

                    <div>
                      <p className="text-sm font-semibold">
                        Manage your cases
                      </p>

                      <p className="mt-1 max-w-xl text-xs leading-5 text-paper/60">
                        Review requests, communicate with clients, and manage your active cases from one place.
                      </p>
                    </div>
                  </div>

                  <Link
                    to="/advocate/case-requests"
                    className="shrink-0"
                  >
                    <Button className="w-full gap-2 rounded-xl bg-paper px-5 text-ink shadow-sm hover:bg-paper/90 sm:w-auto">
                      Open case requests
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </Link>
                </div>
              </section>
            </>
          )}
        </div>
      </div>
    </DashboardShell>
  );
}