import { Link, useLocation } from "react-router-dom";
import { Construction } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { DashboardShell } from "@/components/DashboardShell";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";

export function ComingSoon() {
  const { pathname } = useLocation();
  const { user } = useAuth();
  const isDashboard = user?.role === "admin" || user?.role === "advocate";

  const body = (
    <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-md flex-col items-center justify-center px-6 text-center">
      <Construction className="mb-4 h-8 w-8 text-muted-2" strokeWidth={1.5} />
      <h1 className="font-display text-2xl text-text">Coming soon</h1>
      <p className="mt-2 text-sm text-muted">
        The <code className="rounded bg-surface-2 px-1.5 py-0.5">{pathname}</code> page isn't built yet.
      </p>
      <Link to="/" className="mt-6">
        <Button variant="outline">Back to home</Button>
      </Link>
    </div>
  );

  if (isDashboard) return <DashboardShell>{body}</DashboardShell>;
  return (
    <div>
      <Navbar />
      {body}
    </div>
  );
}
