import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Bell,
  Clock3,
  Trash2,
  CheckCircle2,
  ArrowRight,
} from "lucide-react";

import { useAuth } from "@/context/AuthContext";
import { notificationsApi } from "@/lib/api";

const POLL_MS = 30000;

export function NotificationBell() {
  const { user } = useAuth();

  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [notifications, setNotifications] = useState([]);
  const [deletingId, setDeletingId] = useState(null);

  const boxRef = useRef(null);

  useEffect(() => {
    if (!user) return;

    let cancelled = false;

    function poll() {
      notificationsApi
        .unreadCount()
        .then((res) => {
          if (!cancelled) {
            setUnread(res.data.unread);
          }
        })
        .catch(() => {});
    }

    poll();

    const id = setInterval(poll, POLL_MS);

    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [user]);

  useEffect(() => {
    function onClickOutside(e) {
      if (
        boxRef.current &&
        !boxRef.current.contains(e.target)
      ) {
        setOpen(false);
      }
    }

    document.addEventListener(
      "mousedown",
      onClickOutside
    );

    return () => {
      document.removeEventListener(
        "mousedown",
        onClickOutside
      );
    };
  }, []);

  function formatTime(date) {
    const value = new Date(date);

    if (Number.isNaN(value.getTime())) {
      return "";
    }

    const diff = Date.now() - value.getTime();
    const minutes = Math.floor(diff / 60000);

    if (minutes < 1) return "Just now";

    if (minutes < 60) {
      return `${minutes} min ago`;
    }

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

  function toggleOpen() {
    const next = !open;

    setOpen(next);

    if (next) {
      notificationsApi
        .list()
        .then((res) => {
          setNotifications(
            res.data.notifications || []
          );
        })
        .catch(() => {});

      notificationsApi
        .markRead()
        .then(() => setUnread(0))
        .catch(() => {});
    }
  }

  async function handleDelete(id) {
    setDeletingId(id);

    try {
      await notificationsApi.remove(id);

      setNotifications((current) =>
        current.filter(
          (notification) => notification.id !== id
        )
      );

      setUnread((current) => Math.max(0, current - 1));
    } catch (error) {
      console.error(
        "Failed to delete notification:",
        error
      );
    } finally {
      setDeletingId(null);
    }
  }

  if (!user) return null;

  return (
    <div
      ref={boxRef}
      className="absolute right-4"
    >
      {/* Bell */}
      <button
        type="button"
        onClick={toggleOpen}
        aria-label="Notifications"
        aria-expanded={open}
        className={`group relative flex h-9 w-9 items-center justify-center rounded-xl transition-all ${
          open
            ? "bg-surface-2 text-ink"
            : "text-ink hover:bg-surface-2"
        }`}
      >
        <Bell
          className="h-5 w-5 transition-transform group-hover:scale-105"
          strokeWidth={1.7}
        />

        {unread > 0 && (
          <>
            <span className="absolute right-1.5 top-1.5 h-2 w-2 animate-pulse rounded-full bg-admin" />

            <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full border-2 border-paper bg-admin px-1 text-[9px] font-bold text-paper shadow-sm">
              {unread > 9 ? "9+" : unread}
            </span>
          </>
        )}
      </button>

      {/* Dropdown */}
      {open && (
        <div className="absolute right-0 top-11 z-40 w-[390px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-border bg-paper shadow-xl">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-border bg-surface-2/40 px-4 py-3.5">
            <div>
              <p className="text-sm font-semibold text-text">
                Notifications
              </p>

              <p className="mt-0.5 text-[11px] text-muted">
                Your latest account updates
              </p>
            </div>

            {unread > 0 && (
              <span className="rounded-full bg-ink px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider text-paper">
                {unread} New
              </span>
            )}
          </div>

          {/* List */}
          <div className="max-h-[420px] overflow-y-auto">
            {notifications.length === 0 ? (
              <div className="px-5 py-10 text-center">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-surface-2">
                  <Bell
                    className="h-5 w-5 text-muted"
                    strokeWidth={1.7}
                  />
                </div>

                <p className="mt-3 text-sm font-medium text-text">
                  No notifications
                </p>

                <p className="mt-1 text-xs text-muted">
                  You're all caught up.
                </p>
              </div>
            ) : (
              notifications.map((n, index) => (
                <div
                  key={n.id}
                  className={`group flex items-start gap-3 px-4 py-3.5 transition-colors hover:bg-surface-2/50 ${
                    index !== notifications.length - 1
                      ? "border-b border-border"
                      : ""
                  } ${
                    !n.is_read
                      ? "bg-ink/[0.015]"
                      : ""
                  }`}
                >
                  {/* Icon */}
                  <div
                    className={`relative mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                      !n.is_read
                        ? "bg-ink text-paper"
                        : "bg-surface-2 text-muted"
                    }`}
                  >
                    {!n.is_read ? (
                      <Bell
                        className="h-4 w-4"
                        strokeWidth={1.7}
                      />
                    ) : (
                      <CheckCircle2
                        className="h-4 w-4"
                        strokeWidth={1.7}
                      />
                    )}

                    {!n.is_read && (
                      <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full border border-paper bg-advocate" />
                    )}
                  </div>

                  {/* Content */}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start gap-2">
                      <p className="min-w-0 flex-1 text-sm font-semibold leading-5 text-text">
                        {n.title}
                      </p>

                      {!n.is_read && (
                        <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-advocate" />
                      )}
                    </div>

                    {n.body && (
                      <p className="mt-0.5 line-clamp-2 text-xs leading-5 text-muted">
                        {n.body}
                      </p>
                    )}

                    <div className="mt-1.5 flex items-center gap-1.5">
                      <Clock3
                        className="h-3 w-3 text-muted-2"
                        strokeWidth={1.7}
                      />

                      <span className="text-[10px] text-muted-2">
                        {formatTime(n.created_at)}
                      </span>
                    </div>
                  </div>

                  {/* Delete */}
                  <button
                    type="button"
                    onClick={() => handleDelete(n.id)}
                    disabled={deletingId === n.id}
                    aria-label="Delete notification"
                    title="Delete notification"
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-muted-2 transition-all hover:bg-admin/10 hover:text-admin disabled:opacity-40"
                  >
                    {deletingId === n.id ? (
                      <span className="text-[10px]">
                        ...
                      </span>
                    ) : (
                      <Trash2
                        className="h-3.5 w-3.5"
                        strokeWidth={1.7}
                      />
                    )}
                  </button>
                </div>
              ))
            )}
          </div>

          {/* Footer */}
          {notifications.length > 0 && (
            <Link
              to="/notifications"
              onClick={() => setOpen(false)}
              className="group flex items-center justify-center gap-2 border-t border-border bg-surface-2/30 px-4 py-3 text-xs font-semibold text-ink transition-colors hover:bg-surface-2"
            >
              View all notifications
              <ArrowRight
                className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                strokeWidth={1.7}
              />
            </Link>
          )}
        </div>
      )}
    </div>
  );
}