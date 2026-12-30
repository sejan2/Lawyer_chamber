import { useCallback, useEffect, useRef, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { CheckCircle2, Clock3, RefreshCw, XCircle } from "lucide-react";

import { Navbar } from "@/components/Navbar";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

const POLL_MS = 8000;

// Shown to an advocate after registering (and after logging in) until the admin approves the account.
// It checks the server every few seconds and moves the advocate to their dashboard the moment they are
// approved; the Refresh button does the same check on demand.
export function AdvocateWaiting() {
  const { user, refreshUser, logout } = useAuth();
  const navigate = useNavigate();
  const [checking, setChecking] = useState(false);
  const [lastChecked, setLastChecked] = useState(null);
  const [problem, setProblem] = useState("");
  const busy = useRef(false);

  const status = user?.advocate_status;

  const check = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setChecking(true);
    try {
      const fresh = await refreshUser();
      setProblem("");
      setLastChecked(new Date());
      if (fresh?.advocate_status === "approved") navigate("/advocate/dashboard", { replace: true });
    } catch (err) {
      if (err.response?.status === 401) {
        logout();
        navigate("/login", { replace: true });
      } else {
        setProblem("Couldn't reach the server. We'll keep trying.");
      }
    } finally {
      busy.current = false;
      setChecking(false);
    }
  }, [refreshUser, logout, navigate]);

  useEffect(() => {
    if (!user || user.role !== "advocate") return;
    check();
    const timer = setInterval(() => document.visibilityState === "visible" && check(), POLL_MS);
    const onVisible = () => document.visibilityState === "visible" && check();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
    // check() is stable; run once per mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== "advocate") return <Navigate to="/" replace />;
  if (status === "approved") return <Navigate to="/advocate/dashboard" replace />;

  const rejected = status === "rejected";
  const Icon = rejected ? XCircle : Clock3;

  return (
    <div>
      <Navbar />
      <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-md flex-col justify-center px-6 py-12">
        <Card className="p-6 text-center sm:p-8">
          <div
            className={`mx-auto flex h-14 w-14 items-center justify-center rounded-full ${
              rejected ? "bg-admin/10 text-admin" : "bg-brass/10 text-brass"
            }`}
          >
            <Icon className="h-7 w-7" strokeWidth={1.6} />
          </div>

          <h1 className="mt-5 font-display text-xl text-text">
            {rejected ? "Account not approved" : "Waiting for admin approval"}
          </h1>
          <p className="mt-2 text-sm leading-6 text-muted">
            {rejected
              ? "Your advocate account was not approved. Please contact the admin for details."
              : "Thanks for registering, " + (user.name?.split(" ")[0] || "") + ". The admin is verifying your bar number. This page updates by itself, and you'll go straight to your dashboard once you're approved."}
          </p>

          {!rejected && (
            <div className="mt-6 flex flex-col items-center gap-3">
              <Button onClick={check} disabled={checking} className="gap-2">
                <RefreshCw className={`h-4 w-4 ${checking ? "animate-spin" : ""}`} />
                {checking ? "Checking…" : "Refresh status"}
              </Button>
              <p className="text-xs text-muted-2" aria-live="polite">
                {problem ||
                  (lastChecked
                    ? `Last checked ${lastChecked.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}`
                    : "Checking…")}
              </p>
            </div>
          )}

          {rejected && (
            <p className="mt-5 flex items-center justify-center gap-2 text-xs text-muted-2">
              <CheckCircle2 className="h-3.5 w-3.5" /> You can still browse the site as a visitor.
            </p>
          )}

          <button
            type="button"
            onClick={() => {
              logout();
              navigate("/login");
            }}
            className="mt-6 text-xs font-medium text-muted hover:text-text hover:underline"
          >
            Log out
          </button>
        </Card>
        <p className="mt-6 text-center text-sm text-muted">
          <Link to="/" className="font-medium text-ink hover:underline">Back to home</Link>
        </p>
      </div>
    </div>
  );
}
