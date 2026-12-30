import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { AuthProvider } from "@/context/AuthContext";
import { Navbar } from "@/components/Navbar";
import { Home } from "@/pages/Home";
import { Login } from "@/pages/Login";
import { Register } from "@/pages/Register";
import { AdvocateWaiting } from "@/pages/AdvocateWaiting";
import { useAuth } from "@/context/AuthContext";
import { Navigate } from "react-router-dom";
import { AdvocateProfile } from "@/pages/AdvocateProfile";
import { AdminApproveAdvocates } from "@/pages/AdminApproveAdvocates";
import { AdvocateDetail } from "@/pages/AdvocateDetail";
import { AdvocateCaseRequests } from "@/pages/AdvocateCaseRequests";
import { MyCases } from "@/pages/MyCases";
import { CaseTracking } from "@/pages/CaseTracking";
import { ClientDashboard } from "@/pages/ClientDashboard";
import { UpcomingHearings } from "@/pages/UpcomingHearings";
import { AdminMonitoring } from "@/pages/AdminMonitoring";
import { BlogList } from "@/pages/BlogList";
import { BlogPost } from "@/pages/BlogPost";
import { BlogManager } from "@/pages/BlogManager";
import { AdminAdvocateProfiles } from "@/pages/AdminAdvocateProfiles";
import { AdvocateDashboard } from "@/pages/AdvocateDashboard";
import { AdminDashboard } from "@/pages/AdminDashboard";
import { Notifications } from "@/pages/Notifications";
import { ComingSoon } from "@/pages/ComingSoon";

// An advocate the admin hasn't approved yet only sees the waiting screen.
function ApprovedAdvocateOnly({ children }) {
  const { user } = useAuth();
  if (user?.role === "advocate" && user.advocate_status && user.advocate_status !== "approved")
    return <Navigate to="/advocate/waiting" replace />;
  return children;
}

function AuthPageLayout({ children }) {
  return (
    <div>
      <Navbar />
      {children}
    </div>
  );
}

// A short fade whenever the page changes (keyed on the path, so query-string changes don't replay it).
function PageTransition({ children }) {
  const { pathname } = useLocation();
  return (
    <div key={pathname} className="animate-fade-in">
      {children}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <PageTransition>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<AuthPageLayout><Login /></AuthPageLayout>} />
          <Route path="/register" element={<AuthPageLayout><Register /></AuthPageLayout>} />
          <Route path="/advocate/waiting" element={<AdvocateWaiting />} />
          <Route path="/advocate/profile" element={<ApprovedAdvocateOnly><AdvocateProfile /></ApprovedAdvocateOnly>} />
          <Route path="/advocate/case-requests" element={<ApprovedAdvocateOnly><AdvocateCaseRequests /></ApprovedAdvocateOnly>} />
          <Route path="/cases" element={<MyCases />} />
          <Route path="/dashboard" element={<ClientDashboard />} />
          <Route path="/cases/tracking" element={<CaseTracking />} />
          <Route path="/cases/hearings" element={<UpcomingHearings />} />
          <Route path="/advocate/hearings" element={<ApprovedAdvocateOnly><UpcomingHearings /></ApprovedAdvocateOnly>} />
          <Route path="/admin/hearings" element={<UpcomingHearings />} />
          <Route path="/admin/monitoring" element={<AdminMonitoring />} />
          <Route path="/blog" element={<BlogList />} />
          <Route path="/blog/:id" element={<BlogPost />} />
          <Route path="/advocate/blog" element={<ApprovedAdvocateOnly><BlogManager /></ApprovedAdvocateOnly>} />
          <Route path="/admin/blog" element={<BlogManager />} />
          <Route path="/admin/advocates/profile" element={<AdminAdvocateProfiles />} />
          <Route path="/advocate/case-tracking" element={<ApprovedAdvocateOnly><CaseTracking /></ApprovedAdvocateOnly>} />
          <Route path="/advocate/dashboard" element={<ApprovedAdvocateOnly><AdvocateDashboard /></ApprovedAdvocateOnly>} />
          <Route path="/admin/dashboard" element={<AdminDashboard />} />
          <Route path="/admin/advocates" element={<AdminApproveAdvocates />} />
          <Route path="/advocates/:id" element={<AdvocateDetail />} />
          <Route path="/notifications" element={<Notifications />} />
          {/* Manage Cases sub-features, Monitoring, Upload Lawyers, Blog Upload, etc. —
              build these out, then give each its own <Route> above this line. */}
          <Route path="*" element={<ComingSoon />} />
        </Routes>
        </PageTransition>
      </BrowserRouter>
    </AuthProvider>
  );
}
