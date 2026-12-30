import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Briefcase, CheckCircle2, Clock3, Inbox, Layers } from "lucide-react";

import { Navbar } from "@/components/Navbar";
import { DashboardShell } from "@/components/DashboardShell";
import { CasePanel } from "@/components/CasePanel";
import { CaseListCard } from "@/components/CaseListCard";
import { EmptyState, FilterTabs, PageHeader, StatCard } from "@/components/ui/kit";
import { useAuth } from "@/context/AuthContext";
import { casesApi } from "@/lib/api";
import { ACTIVE_STATUSES, caseRank } from "@/lib/caseFormat";
import { Button } from "@/components/ui/button";

const matches = {
  all: () => true,
  pending: (c) => c.status === "pending",
  active: (c) => ACTIVE_STATUSES.includes(c.status),
  closed: (c) => c.status === "closed",
  rejected: (c) => c.status === "rejected",
};

export function AdvocateCaseRequests() {
  const { user } = useAuth();

  const [cases, setCases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [tab, setTab] = useState("all");

  // The right-hand panel follows the selected case + which of its tabs is open.
  // The selected case is looked up from `cases` by id, so its status is always
  // fresh (e.g. right after Accept the plan tab becomes available).
  const [selectedId, setSelectedId] = useState(null);
  const [panelTab, setPanelTab] = useState("chat");
  const selected = cases.find((c) => c.id === selectedId) || null;
  const panelRef = useRef(null);

  function load() {
    setLoading(true);
    setError("");
    return casesApi
      .mine()
      .then((res) => setCases(res.data.cases || []))
      .catch((err) => setError(err.response?.data?.message || "Couldn't load case requests."))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    if (user?.role === "advocate") load();
  }, [user]);

  function handleOpen(caseItem, nextTab) {
    setSelectedId(caseItem.id);
    setPanelTab(nextTab);
    // On phones the panel sits below the whole list — bring it into view.
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      requestAnimationFrame(() => panelRef.current?.scrollIntoView?.({ behavior: "smooth", block: "start" }));
    }
  }

  async function handleAction(caseItem, status) {
    setBusyId(caseItem.id);
    setError("");
    try {
      await casesApi.updateStatus(caseItem.id, status);
      await load();

      if (status === "approved") {
        // Accepted → go straight to the plan, which is the next thing to send.
        handleOpen(caseItem, "plan");
      } else if (selectedId === caseItem.id && (status === "rejected" || status === "closed")) {
        setSelectedId(null);
        setPanelTab("chat");
      }
    } catch (err) {
      setError(err.response?.data?.message || "Action failed.");
    } finally {
      setBusyId(null);
    }
  }

  if (!user || user.role !== "advocate") {
    return (
      <div>
        <Navbar />
        <div className="mx-auto max-w-md px-6 py-16 text-center">
          <p className="text-text">This page is for advocate accounts only.</p>
          <Link to="/login" className="mt-4 inline-block">
            <Button variant="outline">Log in</Button>
          </Link>
        </div>
      </div>
    );
  }

  const count = (key) => cases.filter(matches[key]).length;
  const filtered = cases
    .filter(matches[tab])
    .sort((a, b) => caseRank(a.status) - caseRank(b.status) || new Date(b.created_at) - new Date(a.created_at));

  return (
    <DashboardShell>
      <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8">
        <PageHeader
          icon={Inbox}
          title="Manage Cases"
          subtitle="Review requests, send case plans and keep your clients updated."
        />

        {error && (
          <p className="mt-4 rounded-lg border border-admin/30 bg-admin/10 px-3 py-2 text-sm text-admin">{error}</p>
        )}

        <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard icon={Layers} label="Total cases" value={count("all")} />
          <StatCard
            icon={Clock3}
            tone="amber"
            label="New requests"
            value={count("pending")}
            hint={count("pending") ? "Waiting for your reply" : "All caught up"}
            onClick={() => setTab("pending")}
            active={tab === "pending"}
          />
          <StatCard icon={Briefcase} tone="blue" label="Active" value={count("active")} onClick={() => setTab("active")} active={tab === "active"} />
          <StatCard icon={CheckCircle2} tone="green" label="Closed" value={count("closed")} onClick={() => setTab("closed")} active={tab === "closed"} />
        </div>

        <div className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
          <section className="min-w-0">
            <FilterTabs
              label="Filter cases"
              value={tab}
              onChange={setTab}
              tabs={[
                { key: "all", label: "All", count: count("all") },
                { key: "pending", label: "Pending", count: count("pending") },
                { key: "active", label: "Active", count: count("active") },
                { key: "closed", label: "Closed", count: count("closed") },
                { key: "rejected", label: "Rejected", count: count("rejected") },
              ]}
            />

            {loading && cases.length === 0 ? (
              <p className="mt-8 text-sm text-muted">Loading…</p>
            ) : filtered.length === 0 ? (
              <div className="mt-4">
                <EmptyState icon={Inbox} title="Nothing here">
                  {tab === "pending" ? "No new requests right now." : "No cases match this filter."}
                </EmptyState>
              </div>
            ) : (
              <div className="mt-4 flex flex-col gap-4">
                {filtered.map((c) => (
                  <CaseListCard
                    key={c.id}
                    c={c}
                    role="advocate"
                    busy={busyId === c.id}
                    onAction={handleAction}
                    onOpen={handleOpen}
                    selectedId={selectedId}
                    selectedTab={panelTab}
                  />
                ))}
              </div>
            )}
          </section>

          {/* Stays in view while the case list scrolls. */}
          <div ref={panelRef} className="min-w-0 scroll-mt-20 lg:sticky lg:top-6">
            <CasePanel caseItem={selected} role="advocate" tab={panelTab} onTabChange={setPanelTab} />
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}
