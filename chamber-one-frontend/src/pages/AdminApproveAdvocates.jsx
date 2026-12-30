import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, Clock3, ShieldCheck, UserCheck, XCircle } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { DashboardShell } from "@/components/DashboardShell";
import { useAuth } from "@/context/AuthContext";
import { adminApi, resolveUploadUrl } from "@/lib/api";
import { Avatar, EmptyState, FilterTabs, PageHeader, StatCard, StatusBadge } from "@/components/ui/kit";
import { Button } from "@/components/ui/button";

function AdvocateRow({ advocate, kind, onAction, busy }) {
  const photo = resolveUploadUrl(advocate.photo_url);

  return (
    <article className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-center gap-4">
        <Avatar name={advocate.name} src={photo} size="lg" />
        <div className="min-w-0">
          <p className="truncate font-semibold text-text">{advocate.name}</p>
          <p className="truncate text-sm text-muted">{advocate.email}</p>
          <p className="mt-0.5 truncate text-xs text-muted-2">
            {advocate.designation || "No designation set"}
            {advocate.bar_number ? ` · Bar #${advocate.bar_number}` : ""}
            {advocate.experience_years ? ` · ${advocate.experience_years}+ yrs` : ""}
          </p>
          {advocate.practice_areas?.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {advocate.practice_areas.slice(0, 3).map((a) => (
                <span key={a} className="rounded-full bg-surface-2 px-2.5 py-0.5 text-[11px] text-muted">
                  {a}
                </span>
              ))}
              {advocate.practice_areas.length > 3 && (
                <span className="rounded-full bg-surface-2 px-2.5 py-0.5 text-[11px] text-muted-2">+{advocate.practice_areas.length - 3}</span>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-2">
        {kind === "account" && (
          <>
            <Button variant="danger" disabled={busy} onClick={() => onAction(advocate.id, { status: "rejected" })}>
              Reject
            </Button>
            <Button disabled={busy} onClick={() => onAction(advocate.id, { status: "approved" })}>
              Approve account
            </Button>
          </>
        )}
        {kind === "profile" && (
          <>
            <Button variant="danger" disabled={busy} onClick={() => onAction(advocate.id, { profile_status: "rejected" })}>
              Reject
            </Button>
            <Button disabled={busy} onClick={() => onAction(advocate.id, { profile_status: "approved" })}>
              Publish profile
            </Button>
          </>
        )}
        {kind === "approved" && <StatusBadge status="completed" label="Live on homepage" />}
        {kind === "rejected" && (
          <StatusBadge status="rejected" label={advocate.status === "rejected" ? "Account rejected" : "Profile rejected"} />
        )}
        <Link to={`/admin/advocates/profile?advocate=${advocate.id}`}>
          <Button variant="outline">Edit profile</Button>
        </Link>
      </div>
    </article>
  );
}

const EMPTY = {
  account: "No new accounts are waiting for approval.",
  profile: "No profile changes are waiting to be published.",
  approved: "No advocates are live on the home page yet.",
  rejected: "Nothing has been rejected.",
};

export function AdminApproveAdvocates() {
  const { user } = useAuth();
  const [advocates, setAdvocates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [tab, setTab] = useState("account");

  function load() {
    setLoading(true);
    adminApi
      .listAdvocates()
      .then((res) => setAdvocates(res.data.advocates || []))
      .catch((err) => setError(err.response?.data?.message || "Couldn't load advocates."))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    if (user?.role === "admin") load();
  }, [user]);

  async function handleAction(userId, body) {
    setBusyId(userId);
    setError("");
    try {
      await adminApi.updateAdvocateStatus(userId, body);
      load();
    } catch (err) {
      setError(err.response?.data?.message || "Action failed.");
    } finally {
      setBusyId(null);
    }
  }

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

  const groups = {
    account: advocates.filter((a) => a.status === "pending"),
    profile: advocates.filter((a) => a.status === "approved" && a.profile_status === "pending"),
    approved: advocates.filter((a) => a.status === "approved" && a.profile_status === "approved"),
    rejected: advocates.filter((a) => a.status === "rejected" || a.profile_status === "rejected"),
  };
  const current = groups[tab];

  return (
    <DashboardShell>
      <div className="mx-auto max-w-5xl px-5 py-8 sm:px-8">
        <PageHeader
          icon={ShieldCheck}
          title="Advocate Approvals"
          subtitle="Review new advocate accounts and publish profile updates to the home page."
        />

        {error && (
          <p className="mt-4 rounded-lg border border-admin/30 bg-admin/10 px-3 py-2 text-sm text-admin">{error}</p>
        )}

        <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard icon={Clock3} tone="amber" label="New accounts" value={groups.account.length} onClick={() => setTab("account")} active={tab === "account"} />
          <StatCard icon={UserCheck} tone="blue" label="Profiles to publish" value={groups.profile.length} onClick={() => setTab("profile")} active={tab === "profile"} />
          <StatCard icon={CheckCircle2} tone="green" label="Live on homepage" value={groups.approved.length} onClick={() => setTab("approved")} active={tab === "approved"} />
          <StatCard icon={XCircle} tone="red" label="Rejected" value={groups.rejected.length} onClick={() => setTab("rejected")} active={tab === "rejected"} />
        </div>

        <div className="mt-8">
          <FilterTabs
            label="Approval status"
            value={tab}
            onChange={setTab}
            tabs={[
              { key: "account", label: "Accounts", count: groups.account.length },
              { key: "profile", label: "Profiles", count: groups.profile.length },
              { key: "approved", label: "Live", count: groups.approved.length },
              { key: "rejected", label: "Rejected", count: groups.rejected.length },
            ]}
          />
        </div>

        {loading && advocates.length === 0 ? (
          <p className="mt-6 text-sm text-muted">Loading…</p>
        ) : current.length === 0 ? (
          <div className="mt-4">
            <EmptyState icon={ShieldCheck} title="Nothing here">
              {EMPTY[tab]}
            </EmptyState>
          </div>
        ) : (
          <div className="mt-4 flex flex-col gap-4">
            {current.map((a) => (
              <AdvocateRow key={a.id} advocate={a} kind={tab} onAction={handleAction} busy={busyId === a.id} />
            ))}
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
