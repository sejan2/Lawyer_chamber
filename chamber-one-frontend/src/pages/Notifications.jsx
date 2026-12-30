import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Bell,
  Clock3,
  Trash2,
  CheckCircle2,
  Info,
  ChevronRight,
  ArrowRight,
  Sparkles,
} from "lucide-react";

import { Navbar } from "@/components/Navbar";
import { DashboardShell } from "@/components/DashboardShell";
import { useAuth } from "@/context/AuthContext";
import { notificationsApi } from "@/lib/api";
import { notificationLink } from "@/lib/caseFormat";
import { Button } from "@/components/ui/button";

export function Notifications() {
  const { user } = useAuth();

  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState(null);

  const isDashboard =
    user?.role === "admin" || user?.role === "advocate";

  useEffect(() => {
    if (!user) return;

    notificationsApi
      .list()
      .then((res) => {
        setNotifications(
          res.data.notifications || []
        );
      })
      .finally(() => {
        setLoading(false);
      });

    notificationsApi.markRead().catch(() => {});
  }, [user]);

  async function handleDelete(id) {
    setDeletingId(id);

    try {
      await notificationsApi.remove(id);

      setNotifications((current) =>
        current.filter(
          (notification) => notification.id !== id
        )
      );
    } catch (error) {
      console.error(
        "Failed to delete notification:",
        error
      );
    } finally {
      setDeletingId(null);
    }
  }

  function formatDate(date) {
    const value = new Date(date);

    if (Number.isNaN(value.getTime())) {
      return "Unknown time";
    }

    return value.toLocaleString([], {
      dateStyle: "medium",
      timeStyle: "short",
    });
  }

  function getRelativeTime(date) {
    const value = new Date(date);

    if (Number.isNaN(value.getTime())) {
      return "";
    }

    const diff = Date.now() - value.getTime();
    const minutes = Math.floor(diff / 60000);

    if (minutes < 1) return "Just now";
    if (minutes < 60) return `${minutes} min ago`;

    const hours = Math.floor(minutes / 60);

    if (hours < 24) {
      return `${hours} hr ago`;
    }

    const days = Math.floor(hours / 24);

    if (days < 7) {
      return `${days} day${days > 1 ? "s" : ""} ago`;
    }

    return value.toLocaleDateString([], {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  }

  if (!user) {
    return (
      <div>
        <Navbar />

        <div className="mx-auto max-w-md px-6 py-20 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-border bg-surface-2">
            <Bell
              className="h-6 w-6 text-muted"
              strokeWidth={1.7}
            />
          </div>

          <h2 className="mt-5 text-lg font-semibold text-text">
            Sign in to view notifications
          </h2>

          <p className="mt-2 text-sm leading-6 text-muted">
            Your notifications and account updates will appear here.
          </p>

          <Link to="/login" className="mt-6 inline-block">
            <Button className="gap-2 rounded-xl px-5">
              Log in
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  const body = (
    <div className="w-full px-5 py-7 sm:px-8 lg:px-10">
      <div className="mx-auto max-w-6xl">
        {/* Header */}
        <div className="relative overflow-hidden rounded-2xl border border-border bg-paper p-6 shadow-sm sm:p-8">
          <div className="absolute -right-10 -top-10 h-36 w-36 rounded-full bg-ink/5 blur-3xl" />

          <div className="relative flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
            <div>
              <div className="mb-3 flex items-center gap-2 text-xs font-medium text-muted">
                <span>Account</span>
                <ChevronRight className="h-3.5 w-3.5" />
                <span className="text-ink">Notifications</span>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-ink text-paper shadow-sm">
                  <Bell
                    className="h-5 w-5"
                    strokeWidth={1.7}
                  />
                </div>

                <div>
                  <h1 className="font-display text-2xl text-text sm:text-3xl">
                    Notifications
                  </h1>

                  <p className="mt-1 text-sm text-muted">
                    Stay up to date with your latest activity.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 self-start rounded-full border border-border bg-surface-2 px-3 py-2 sm:self-auto">
              <Sparkles
                className="h-3.5 w-3.5 text-ink"
                strokeWidth={1.7}
              />

              <span className="text-xs font-semibold text-text">
                Account Updates
              </span>
            </div>
          </div>
        </div>

        {/* Content */}
        {loading ? (
          <div className="py-20 text-center">
            <Clock3 className="mx-auto h-5 w-5 animate-pulse text-muted" />
            <p className="mt-3 text-sm text-muted">
              Loading notifications…
            </p>
          </div>
        ) : notifications.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-border bg-paper px-6 py-16 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-2">
              <Bell
                className="h-6 w-6 text-muted"
                strokeWidth={1.7}
              />
            </div>

            <h2 className="mt-5 text-sm font-semibold text-text">
              No notifications yet
            </h2>

            <p className="mx-auto mt-1 max-w-sm text-xs leading-5 text-muted">
              New case updates, profile updates, and other important activity will appear here.
            </p>
          </div>
        ) : (
          <div className="mt-6 overflow-hidden rounded-2xl border border-border bg-paper shadow-sm">
            {/* List header */}
            <div className="flex items-center justify-between border-b border-border bg-surface-2/40 px-5 py-3.5">
              <div>
                <p className="text-xs font-semibold text-text">
                  Recent notifications
                </p>

                <p className="mt-0.5 text-[11px] text-muted">
                  {notifications.length} notification
                  {notifications.length !== 1 ? "s" : ""}
                </p>
              </div>

              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-paper">
                <Bell
                  className="h-3.5 w-3.5 text-ink"
                  strokeWidth={1.7}
                />
              </div>
            </div>

            {/* List */}
            <div>
              {notifications.map((n, index) => (
                <div
                  key={n.id}
                  className={`group flex items-start gap-4 px-5 py-5 transition-all hover:bg-surface-2/40 sm:px-6 ${
                    !n.is_read
                      ? "bg-ink/[0.015]"
                      : ""
                  } ${
                    index !== notifications.length - 1
                      ? "border-b border-border"
                      : ""
                  }`}
                >
                  {/* Icon */}
                  <div
                    className={`relative mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                      !n.is_read
                        ? "bg-ink text-paper shadow-sm"
                        : "bg-surface-2 text-muted"
                    }`}
                  >
                    {!n.is_read ? (
                      <Bell
                        className="h-5 w-5"
                        strokeWidth={1.7}
                      />
                    ) : (
                      <CheckCircle2
                        className="h-5 w-5"
                        strokeWidth={1.7}
                      />
                    )}

                    {!n.is_read && (
                      <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border-2 border-paper bg-advocate" />
                    )}
                  </div>

                  {/* Content */}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <div className="flex items-center gap-1.5">
                        <Info
                          className="h-3.5 w-3.5 text-muted-2"
                          strokeWidth={1.7}
                        />

                        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-2">
                          Notification
                        </span>
                      </div>

                      <span className="text-[10px] text-muted-2">
                        •
                      </span>

                      <div className="flex items-center gap-1.5">
                        <Clock3
                          className="h-3.5 w-3.5 text-muted-2"
                          strokeWidth={1.7}
                        />

                        <span className="text-[10px] font-medium text-muted">
                          {getRelativeTime(n.created_at)}
                        </span>
                      </div>

                      {!n.is_read && (
                        <span className="rounded-full bg-ink px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-paper">
                          New
                        </span>
                      )}
                    </div>

                    <h2 className="mt-2 text-sm font-semibold text-text">
                      {n.title}
                    </h2>

                    {n.body && (
                      <p className="mt-1 max-w-4xl text-sm leading-6 text-muted">
                        {n.body}
                      </p>
                    )}

                    <p className="mt-2 text-[11px] text-muted-2">
                      {formatDate(n.created_at)}
                    </p>

                    {(() => {
                      const link = notificationLink(n, user.role);
                      return link ? (
                        <Link
                          to={link.to}
                          className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-ink hover:underline"
                        >
                          {link.label}
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      ) : null;
                    })()}
                  </div>

                  {/* Delete */}
                  <button
                    type="button"
                    onClick={() => handleDelete(n.id)}
                    disabled={deletingId === n.id}
                    aria-label="Delete notification"
                    title="Delete notification"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-transparent text-muted-2 transition-all hover:border-admin/20 hover:bg-admin/10 hover:text-admin disabled:cursor-not-allowed disabled:opacity-40 sm:opacity-0 sm:group-hover:opacity-100"
                  >
                    {deletingId === n.id ? (
                      <span className="text-xs">
                        ...
                      </span>
                    ) : (
                      <Trash2
                        className="h-4 w-4"
                        strokeWidth={1.7}
                      />
                    )}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );

  if (isDashboard) {
    return <DashboardShell>{body}</DashboardShell>;
  }

  return (
    <div>
      <Navbar />
      {body}
    </div>
  );
}