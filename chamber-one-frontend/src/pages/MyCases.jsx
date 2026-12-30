import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Briefcase, CheckCircle2, Clock3, Layers } from "lucide-react";
import { Navbar } from "@/components/Navbar";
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

const POLL_MS = 20000;

export function MyCases() {
  const { user } = useAuth();
  const [cases, setCases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("all");
  const [selectedId, setSelectedId] = useState(null);
  const [panelTab, setPanelTab] = useState("chat");
  const selected = cases.find((c) => c.id === selectedId) || null;
  const panelRef = useRef(null);

  // `silent` refreshes in the background (no "Loading…" flash) — used by the
  // poll so an accepted request, or a new plan, appears without a page reload.
  function load(silent = false) {
    if (!silent) {
      setLoading(true);
      setError("");
    }
    casesApi
      .mine()
      .then((res) => setCases(res.data.cases || []))
      .catch((err) => {
        if (!silent) setError(err.response?.data?.message || "Couldn't load your cases.");
      })
      .finally(() => {
        if (!silent) setLoading(false);
      });
  }

  useEffect(() => {
    if (user?.role !== "user") return;
    load();
    const id = setInterval(() => load(true), POLL_MS);
    return () => clearInterval(id);
  }, [user]);

  function handleOpen(caseItem, nextTab) {
    setSelectedId(caseItem.id);
    setPanelTab(nextTab);
    // On phones the panel sits below the whole list — bring it into view.
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      requestAnimationFrame(() => panelRef.current?.scrollIntoView?.({ behavior: "smooth", block: "start" }));
    }
  }

  if (!user || user.role !== "user") {
    return (
      <div>
        <Navbar />
        <div className="mx-auto max-w-md px-6 py-16 text-center">
          <p className="text-text">This page is for client accounts only.</p>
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
    <div>
      <Navbar />
      <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8">
        <PageHeader
          icon={Briefcase}
          title="My Cases"
          subtitle="Your requests, your advocates, and every update in one place."
          actions={
            <a href="/#advocates">
              <Button variant="outline">Find an advocate</Button>
            </a>
          }
        />

        {error && (
          <p className="mt-4 rounded-lg border border-admin/30 bg-admin/10 px-3 py-2 text-sm text-admin">{error}</p>
        )}

        <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard icon={Layers} label="Total cases" value={count("all")} />
          <StatCard icon={Clock3} tone="amber" label="Awaiting reply" value={count("pending")} onClick={() => setTab("pending")} active={tab === "pending"} />
          <StatCard icon={Briefcase} tone="blue" label="Active" value={count("active")} onClick={() => setTab("active")} active={tab === "active"} />
          <StatCard icon={CheckCircle2} tone="green" label="Closed" value={count("closed")} onClick={() => setTab("closed")} active={tab === "closed"} />
        </div>

        {/* Same split as the advocate's Manage Cases page. */}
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

            {loading ? (
              <p className="mt-8 text-sm text-muted">Loading…</p>
            ) : filtered.length === 0 ? (
              <div className="mt-4">
                <EmptyState icon={Briefcase} title="No cases here">
                  {cases.length === 0
                    ? "Find an advocate on the home page and send your first request."
                    : "No cases match this filter."}
                </EmptyState>
              </div>
            ) : (
              <div className="mt-4 flex flex-col gap-4">
                {filtered.map((c) => (
                  <CaseListCard
                    key={c.id}
                    c={c}
                    role="user"
                    onOpen={handleOpen}
                    selectedId={selectedId}
                    selectedTab={panelTab}
                  />
                ))}
              </div>
            )}
          </section>

          <div ref={panelRef} className="min-w-0 scroll-mt-20 lg:sticky lg:top-6">
            <CasePanel caseItem={selected} role="user" tab={panelTab} onTabChange={setPanelTab} />
          </div>
        </div>
      </div>
    </div>
  );
}
