import { Navigate } from "react-router-dom";
import { Navbar } from "@/components/Navbar";
import { Hero } from "@/components/Hero";
import { AdvocatesSection } from "@/components/AdvocatesSection";
import { BlogSection } from "@/components/BlogSection";
import { SiteFooter } from "@/components/SiteFooter";
import { useAuth } from "@/context/AuthContext";

export function Home() {
  const { user } = useAuth();

  // The public homepage isn't for advocates or admins — send them to their
  // dashboard even if they land on "/" directly (bookmark, typed URL, etc).
  if (user?.role === "advocate") {
    return <Navigate to="/advocate/dashboard" replace />;
  }
  if (user?.role === "admin") {
    return <Navigate to="/admin/dashboard" replace />;
  }

  return (
    <div>
      <Navbar />
      <Hero />
      <AdvocatesSection />
      <BlogSection />
      <SiteFooter />
    </div>
  );
}
