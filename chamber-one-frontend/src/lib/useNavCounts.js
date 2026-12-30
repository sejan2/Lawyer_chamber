import { useEffect, useState } from "react";
import { adminApi, casesApi, notificationsApi } from "@/lib/api";

const POLL_MS = 60000;

// The numbers shown on menu items and the top-bar bell:
//   unread           → Notifications (every role)
//   pendingRequests  → advocate: new case requests waiting for an answer
//   pendingApprovals → admin: advocates waiting for approval
// Refreshes every minute, and again whenever `refreshKey` changes (e.g. the menu opens).
export function useNavCounts(user, refreshKey) {
  const [counts, setCounts] = useState({ unread: 0, pendingRequests: 0, pendingApprovals: 0 });

  useEffect(() => {
    if (!user) {
      setCounts({ unread: 0, pendingRequests: 0, pendingApprovals: 0 });
      return;
    }
    let cancelled = false;
    const patch = (changes) => !cancelled && setCounts((c) => ({ ...c, ...changes }));

    function load() {
      notificationsApi.unreadCount().then((r) => patch({ unread: r.data.unread || 0 })).catch(() => {});
      if (user.role === "advocate") {
        casesApi
          .mine()
          .then((r) => patch({ pendingRequests: (r.data.cases || []).filter((c) => c.status === "pending").length }))
          .catch(() => {});
      }
      if (user.role === "admin") {
        adminApi.getDashboard().then((r) => patch({ pendingApprovals: r.data.pending_approvals || 0 })).catch(() => {});
      }
    }

    load();
    const id = setInterval(load, POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [user?.id, user?.role, refreshKey]); // eslint-disable-line react-hooks/exhaustive-deps

  return counts;
}
