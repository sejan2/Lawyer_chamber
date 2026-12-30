import { useEffect, useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Activity,
  Bell,
  Briefcase,
  CalendarClock,
  ChevronRight,
  Contact,
  CreditCard,
  FileText,
  Headset,
  Home,
  Inbox,
  Info,
  LayoutDashboard,
  ListChecks,
  LogOut,
  MonitorSmartphone,
  Newspaper,
  PenSquare,
  Phone,
  ShieldCheck,
  UserCircle,
  UserCog,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const SUPPORT_PHONE = "+8801315557711";

// ── Menu content, grouped. `badge` names which live count (see useNavCounts) is shown on the item. ──

const discover = {
  title: "Discover",
  items: [
    { label: "Home", icon: Home, href: "/" },
    { label: "Lawyers", icon: Users, href: "/#advocates", expandable: true },
    { label: "Legal Insights", icon: Newspaper, href: "/blog" },
    { label: "About Us", icon: Info, href: "/#about", expandable: true },
  ],
};

const support = {
  title: "Support",
  items: [
    { label: "Help / AI Assistant", icon: Headset, href: "/#help", expandable: true },
    { label: "Contact / Helpline", icon: Contact, href: "/#contact" },
    { label: "Subscription", icon: MonitorSmartphone, href: "/#subscription" },
    { label: "Platform Fees", icon: CreditCard, href: "/#fees" },
  ],
};

const SECTIONS = {
  guest: [discover, support],
  user: [
    {
      title: "Workspace",
      items: [
        { label: "Dashboard", icon: LayoutDashboard, href: "/dashboard" },
        { label: "My Cases", icon: Briefcase, href: "/cases" },
        { label: "Case Tracking", icon: ListChecks, href: "/cases/tracking" },
        { label: "Upcoming Hearings", icon: CalendarClock, href: "/cases/hearings" },
        { label: "Notifications", icon: Bell, href: "/notifications", badge: "unread" },
      ],
    },
    discover,
    support,
  ],
  advocate: [
    {
      title: "Workspace",
      items: [
        { label: "Dashboard", icon: LayoutDashboard, href: "/advocate/dashboard" },
        { label: "Manage Cases", icon: Inbox, href: "/advocate/case-requests", badge: "pendingRequests", tone: "amber" },
        { label: "Case Tracking", icon: ListChecks, href: "/advocate/case-tracking" },
        { label: "Upcoming Hearings", icon: CalendarClock, href: "/advocate/hearings" },
        { label: "Notifications", icon: Bell, href: "/notifications", badge: "unread" },
      ],
    },
    { title: "Content", items: [{ label: "Upload Blog", icon: PenSquare, href: "/advocate/blog" }] },
    { title: "Account", items: [{ label: "My Profile", icon: UserCircle, href: "/advocate/profile" }] },
  ],
  admin: [
    {
      title: "Overview",
      items: [
        { label: "Dashboard", icon: LayoutDashboard, href: "/admin/dashboard" },
        { label: "Monitoring", icon: Activity, href: "/admin/monitoring" },
        { label: "Upcoming Hearing", icon: CalendarClock, href: "/admin/hearings" },
      ],
    },
    {
      title: "People",
      items: [
        { label: "Approve Advocate", icon: ShieldCheck, href: "/admin/advocates", badge: "pendingApprovals", tone: "red" },
        { label: "Upload Advocate Profile", icon: UserCog, href: "/admin/advocates/profile" },
      ],
    },
    { title: "Content", items: [{ label: "Upload Blog", icon: PenSquare, href: "/admin/blog" }] },
  ],
};

function Badge({ value, active }) {
  if (!value) return null;
  return (
    <span
      className={cn(
        "flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold transition-colors",
        active ? "bg-white text-ink" : "bg-ink text-white"
      )}
    >
      {value > 9 ? "9+" : value}
    </span>
  );
}

function NavItem({ item, active, count, onClick, open, index }) {
  const Icon = item.icon;
  const className = cn(
    "group flex items-center gap-3 rounded-xl px-2.5 py-2 text-[15px] font-medium transition-all duration-300",
    // each row eases in when the menu opens, one after the other
    open ? "translate-x-0 opacity-100" : "-translate-x-3 opacity-0",
    active ? "bg-ink text-white shadow-sm" : "text-text/80 hover:bg-tint hover:text-text"
  );
  const style = { transitionDelay: open ? `${90 + index * 28}ms` : "0ms" };
  const content = (
    <>
      <span
        className={cn(
          "flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] transition-all duration-200",
          active ? "bg-white/15 text-white" : "bg-tint text-ink group-hover:scale-105 group-hover:bg-white"
        )}
      >
        <Icon className="h-[18px] w-[18px]" strokeWidth={1.7} />
      </span>
      <span className="flex-1 truncate">{item.label}</span>
      <Badge value={count} active={active} />
      {item.expandable && !count && (
        <ChevronRight
          className={cn("h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5", active ? "text-white/70" : "text-muted-2")}
          strokeWidth={1.75}
        />
      )}
    </>
  );

  // Real pages go through the router (no full reload); "/#section" anchors stay plain links.
  if (item.href.startsWith("/") && !item.href.includes("#")) {
    return (
      <Link to={item.href} onClick={onClick} className={className} style={style} aria-current={active ? "page" : undefined}>
        {content}
      </Link>
    );
  }
  return (
    <a href={item.href} onClick={onClick} className={className} style={style}>
      {content}
    </a>
  );
}

export function Sidebar({ open, onClose, counts = { unread: 0, pendingRequests: 0, pendingApprovals: 0 } }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const closeBtn = useRef(null);
  const sections = SECTIONS[user?.role] || SECTIONS.guest;

  // Esc closes; the page behind doesn't scroll while the menu is open; focus lands on the close button.
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeBtn.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  let rowIndex = 0;

  return (
    <>
      {/* Backdrop */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className={cn(
          "fixed inset-0 z-40 bg-ink-2/50 backdrop-blur-[2px] transition-opacity duration-300",
          open ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0"
        )}
      />

      {/* Drawer */}
      <aside
        aria-label="Main menu"
        aria-hidden={!open}
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-[310px] max-w-[88vw] flex-col bg-surface transition-transform duration-300 ease-out",
          open ? "translate-x-0 shadow-2xl" : "-translate-x-full"
        )}
      >
        {/* Header: the logo on a soft teal wash, with a thin brand line on top */}
        <div className="relative shrink-0 overflow-hidden border-b border-border bg-gradient-to-br from-tint via-surface to-surface px-6 pb-5 pt-6">
          <div aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-ink" />
          <div
            aria-hidden="true"
            className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-tint-2/50 blur-2xl"
          />
          <div className="relative flex items-center justify-between">
            <div className={cn("transition-all duration-500", open ? "translate-y-0 opacity-100" : "-translate-y-2 opacity-0")} style={{ transitionDelay: open ? "60ms" : "0ms" }}>
              <Logo size="lg" />
            </div>
            <button
              ref={closeBtn}
              onClick={onClose}
              aria-label="Close menu"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-tint text-ink outline-none transition-all hover:rotate-90 hover:bg-tint-2 focus-visible:ring-2 focus-visible:ring-ink/40"
            >
              <X className="h-[18px] w-[18px]" />
            </button>
          </div>

          {!user && (
            <div className="relative mt-5 grid grid-cols-2 gap-2">
              <Link to="/login" onClick={onClose}>
                <Button variant="outline" className="w-full">
                  Login
                </Button>
              </Link>
              <Link to="/register" onClick={onClose}>
                <Button className="w-full">Register</Button>
              </Link>
            </div>
          )}
        </div>

        {/* Navigation. No scrollbar: it scrolls quietly when the list is longer than the screen. */}
        <nav className="min-h-0 flex-1 overflow-y-auto px-3 pb-8 pt-1 [mask-image:linear-gradient(to_bottom,black_calc(100%-28px),transparent)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {sections.map((section) => (
            <div key={section.title}>
              <p className="px-2.5 pb-1.5 pt-4 text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-2">{section.title}</p>
              <div className="flex flex-col gap-0.5">
                {section.items.map((item) => (
                  <NavItem
                    key={item.label}
                    item={item}
                    index={rowIndex++}
                    open={open}
                    active={!item.href.includes("#") && location.pathname === item.href}
                    count={item.badge ? counts[item.badge] : 0}
                    onClick={onClose}
                  />
                ))}
              </div>
            </div>
          ))}
        </nav>

        {/* Footer: helpline and log out */}
        <div className="shrink-0 space-y-2.5 border-t border-border bg-paper px-4 py-4">
          <a
            href={`tel:${SUPPORT_PHONE}`}
            className="flex items-center gap-3 rounded-xl border border-border bg-surface px-3 py-2.5 transition-colors hover:border-tint-2 hover:bg-tint"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-ink text-white">
              <Phone className="h-4 w-4" strokeWidth={1.7} />
            </span>
            <span className="min-w-0">
              <span className="block text-[11px] text-muted">24/7 Helpline</span>
              <span className="block text-sm font-semibold text-text">{SUPPORT_PHONE}</span>
            </span>
          </a>
          {user && (
            <Button
              variant="outline"
              className="w-full gap-2"
              onClick={() => {
                logout();
                onClose();
                navigate("/");
              }}
            >
              <LogOut className="h-4 w-4" strokeWidth={1.75} />
              Log out
            </Button>
          )}
          <p className="text-center text-[11px] text-muted-2">© {new Date().getFullYear()} Law Chamber</p>
        </div>
      </aside>
    </>
  );
}
