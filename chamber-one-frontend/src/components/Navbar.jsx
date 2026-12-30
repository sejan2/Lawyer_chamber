import { useState } from "react";
import { Link } from "react-router-dom";
import { Bell, Menu } from "lucide-react";
import { Logo } from "@/components/Logo";
import { Sidebar } from "@/components/Sidebar";
import { Avatar } from "@/components/ui/kit";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/AuthContext";
import { useNavCounts } from "@/lib/useNavCounts";

export function Navbar() {
  const [open, setOpen] = useState(false);
  const { user } = useAuth();
  const counts = useNavCounts(user, open);

  // Advocates and admins work entirely inside their own dashboards — the
  // public homepage isn't for them, so the logo takes them there instead.
  const dashboardByRole = { advocate: "/advocate/dashboard", admin: "/admin/dashboard", user: "/" };
  const logoTarget = dashboardByRole[user?.role] || "/";
  const accountTarget = { advocate: "/advocate/profile", admin: "/admin/dashboard", user: "/dashboard" }[user?.role];

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-border bg-paper/90 backdrop-blur">
        <div className="relative flex h-16 items-center justify-center px-4">
          <button
            onClick={() => setOpen(true)}
            aria-label="Open menu"
            className="absolute left-3 flex h-10 w-10 items-center justify-center rounded-xl text-ink transition-colors hover:bg-ink/5"
          >
            <Menu className="h-6 w-6" strokeWidth={1.75} />
          </button>

          <Link to={logoTarget}>
            <Logo size="lg" />
          </Link>

          <div className="absolute right-3 flex items-center gap-1.5">
            {user ? (
              <>
                <Link
                  to="/notifications"
                  aria-label={counts.unread ? `Notifications, ${counts.unread} unread` : "Notifications"}
                  className="relative flex h-10 w-10 items-center justify-center rounded-xl text-ink transition-colors hover:bg-ink/5"
                >
                  <Bell className="h-[22px] w-[22px]" strokeWidth={1.7} />
                  {counts.unread > 0 && (
                    <span className="absolute right-1 top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-ink px-1 text-[10px] font-semibold text-white ring-2 ring-paper">
                      {counts.unread > 9 ? "9+" : counts.unread}
                    </span>
                  )}
                </Link>
                <Link to={accountTarget} aria-label="Your account" className="rounded-full transition-opacity hover:opacity-80">
                  <Avatar name={user.name} size="sm" className="bg-ink text-white ring-0" />
                </Link>
              </>
            ) : (
              <>
                <Link to="/login">
                  <Button variant="ghost" size="sm">
                    Login
                  </Button>
                </Link>
                <Link to="/register" className="hidden sm:block">
                  <Button size="sm">Register</Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <Sidebar open={open} onClose={() => setOpen(false)} counts={counts} />
    </>
  );
}
