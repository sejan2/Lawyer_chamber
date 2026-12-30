import { Navbar } from "@/components/Navbar";

// Admin and advocate pages used to sit inside a fixed dark sidebar. They now
// use the exact same chrome as the client side: the top bar with the menu
// button that opens the cream slide-out drawer (see Sidebar.jsx, which holds
// the per-role menu). The name is kept so every page that wraps itself in
// <DashboardShell> picks up the new layout without being touched.
export function DashboardShell({ children }) {
  return (
    <div className="min-h-screen bg-paper">
      <Navbar />
      <main className="min-w-0">{children}</main>
    </div>
  );
}
