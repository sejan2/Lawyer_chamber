import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  CalendarClock,
  Folder,
  PenSquare,
  Scale,
  ShieldCheck,
  UserCog,
  Users,
  Wallet,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { DashboardShell } from "@/components/DashboardShell";
import { useAuth } from "@/context/AuthContext";
import { adminApi, overviewApi } from "@/lib/api";
import { SectionTitle, StatCard } from "@/components/ui/kit";
import { Button } from "@/components/ui/button";

const STATUS_BARS = [
  { key: "pending", label: "Pending", color: "bg-brass" },
  { key: "approved", label: "Accepted", color: "bg-advocate" },
  { key: "in_progress", label: "In progress", color: "bg-client" },
  { key: "closed", label: "Closed", color: "bg-muted-2" },
  { key: "rejected", label: "Rejected", color: "bg-admin" },
];

export function AdminDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [counts, setCounts] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (user?.role !== "admin") {
      setLoading(false);
      return;
    }
    Promise.all([adminApi.getDashboard(), overviewApi.monitoring().catch(() => null)])
      .then(([dash, mon]) => {
        setData(dash.data);
        setCounts(mon?.data?.counts || null);
      })
      .catch(() => setError("Couldn't load the dashboard."))
      .finally(() => setLoading(false));
  }, [user]);

  if (!user || user.role !== "admin") {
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

  const pending = data?.pending_approvals ?? 0;
  const totalCases = counts?.total ?? data?.total_cases ?? 0;
  const actions = [
    { to: "/admin/advocates", icon: ShieldCheck, title: "Approve advocates", text: "Review accounts and publish profiles.", badge: pending },
    { to: "/admin/advocates/profile", icon: UserCog, title: "Upload advocate profile", text: "Add a photo and details for an advocate." },
    { to: "/admin/blog", icon: PenSquare, title: "Upload blog", text: "Publish a photo or video insight." },
    { to: "/admin/monitoring", icon: Activity, title: "Monitoring", text: "Every case and how far along it is." },
    { to: "/admin/hearings", icon: CalendarClock, title: "Upcoming hearings", text: "All pending hearings, soonest first." },
  ];

  return (
    <DashboardShell>
      <div className="mx-auto max-w-6xl px-5 py-8 sm:px-8">
        <section className="relative overflow-hidden rounded-3xl bg-ink px-7 py-8 text-paper shadow-lg sm:px-10">
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[radial-gradient(circle_at_90%_0%,rgba(140,200,220,0.28),transparent_55%),radial-gradient(circle_at_0%_100%,rgba(255,255,255,0.10),transparent_50%)]"
          />
          <div className="relative flex flex-wrap items-end justify-between gap-6">
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.2em] text-paper/55">Admin console</p>
              <h1 className="mt-2 font-display text-3xl leading-tight sm:text-4xl">Platform overview</h1>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-paper/75">
                {pending > 0
                  ? `${pending} advocate${pending === 1 ? " is" : "s are"} waiting for your review.`
                  : "No approvals are waiting."}
              </p>
            </div>
            <Link to="/admin/advocates">
              <Button variant="light" className="gap-2">
                Review approvals <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </section>

        {error && (
          <p className="mt-4 rounded-lg border border-admin/30 bg-admin/10 px-3 py-2 text-sm text-admin">{error}</p>
        )}

        {loading ? (
          <p className="mt-8 text-sm text-muted">Loading…</p>
        ) : (
          <>
            <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
              <StatCard icon={Users} tone="blue" label="Total users" value={(data?.total_users ?? 0).toLocaleString()} />
              <StatCard icon={Scale} tone="green" label="Advocates" value={(data?.total_advocates ?? 0).toLocaleString()} />
              <StatCard icon={Folder} tone="amber" label="Cases" value={(data?.total_cases ?? 0).toLocaleString()} />
              <StatCard icon={Wallet} tone="neutral" label="Revenue" value={`৳ ${Number(data?.revenue ?? 0).toLocaleString()}`} />
            </div>

            <section className="mt-8 rounded-2xl border border-border bg-surface p-6 shadow-sm">
              <SectionTitle title="Case status" to="/admin/monitoring" linkLabel="Open monitoring" />
              {counts && totalCases > 0 ? (
                <>
                  <div className="flex h-3 overflow-hidden rounded-full bg-surface-2">
                    {STATUS_BARS.map((s) =>
                      counts[s.key] ? (
                        <div key={s.key} className={s.color} style={{ width: `${(counts[s.key] / totalCases) * 100}%` }} title={`${s.label}: ${counts[s.key]}`} />
                      ) : null
                    )}
                  </div>
                  <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2">
                    {STATUS_BARS.map((s) => (
                      <span key={s.key} className="flex items-center gap-2 text-sm text-muted">
                        <span className={`h-2.5 w-2.5 rounded-full ${s.color}`} />
                        {s.label} <span className="font-semibold text-text">{counts[s.key] ?? 0}</span>
                      </span>
                    ))}
                  </div>
                </>
              ) : (
                <p className="text-sm text-muted">No cases yet.</p>
              )}
            </section>

            <section className="mt-8">
              <SectionTitle title="Quick actions" />
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {actions.map(({ to, icon: Icon, title, text, badge }) => (
                  <Link
                    key={to}
                    to={to}
                    className="group flex items-start gap-4 rounded-2xl border border-border bg-surface p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md"
                  >
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-ink text-paper">
                      <Icon className="h-5 w-5" strokeWidth={1.6} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2 font-semibold text-text">
                        {title}
                        {badge > 0 && (
                          <span className="rounded-full bg-admin px-2 py-0.5 text-[11px] font-semibold text-paper">{badge}</span>
                        )}
                      </span>
                      <span className="mt-0.5 block text-sm text-muted">{text}</span>
                    </span>
                    <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-muted-2 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                ))}
              </div>
            </section>
          </>
        )}
      </div>
    </DashboardShell>
  );
}
