import { Link } from "react-router-dom";
import { Phone } from "lucide-react";
import { Logo } from "@/components/Logo";

const SUPPORT_PHONE = "+8801315557711";

// Closes the public home page. "about" and "contact" are the targets of the menu links.
export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-surface">
      <div className="mx-auto grid max-w-7xl gap-10 px-6 py-12 sm:px-10 md:grid-cols-[1.5fr_1fr_1fr]">
        <div id="about" className="scroll-mt-16">
          <Logo size="lg" />
          <p className="mt-5 max-w-sm text-sm leading-relaxed text-muted">
            Verified advocates across Bangladesh, from district courts to the Supreme Court.
          </p>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-2">Explore</h3>
          <ul className="mt-4 space-y-2.5 text-sm text-text/80">
            <li><a href="/#advocates" className="transition-colors hover:text-ink">Find an advocate</a></li>
            <li><Link to="/blog" className="transition-colors hover:text-ink">Legal insights</Link></li>
            <li><Link to="/register" className="transition-colors hover:text-ink">Create an account</Link></li>
            <li><Link to="/login" className="transition-colors hover:text-ink">Log in</Link></li>
          </ul>
        </div>

        <div id="contact" className="scroll-mt-16">
          <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-2">Contact</h3>
          <a href={`tel:${SUPPORT_PHONE}`} className="mt-4 flex items-center gap-3 text-sm text-text/80 transition-colors hover:text-ink">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-tint text-ink">
              <Phone className="h-4 w-4" />
            </span>
            {SUPPORT_PHONE}
          </a>
          <p className="mt-3 text-xs text-muted">Open 24 hours, every day.</p>
        </div>
      </div>
      <div className="bg-ink">
        <p className="mx-auto max-w-7xl px-6 py-4 text-xs text-white/70 sm:px-10">
          © {new Date().getFullYear()} Law Chamber. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
