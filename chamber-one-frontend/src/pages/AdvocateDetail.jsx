import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Briefcase, MapPin, GraduationCap, ShieldCheck, IdCard, X, Info, Scale } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { useAuth } from "@/context/AuthContext";
import { publicApi, casesApi, resolveUploadUrl } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

function CaseRequestModal({ advocate, onClose }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [files, setFiles] = useState([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSending(true);
    try {
      let payload;
      if (files.length) {
        payload = new FormData();
        payload.append("advocate_id", advocate.id);
        payload.append("title", title);
        payload.append("description", description);
        files.forEach((f) => payload.append("files", f));
      } else {
        payload = { advocate_id: advocate.id, title, description };
      }
      await casesApi.create(payload);
      setSent(true);
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't send your request.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-4">
      <Card className="relative w-full max-w-lg p-6 sm:p-8">
        <button
          onClick={onClose}
          aria-label="Close"
          className="absolute right-4 top-4 text-muted-2 hover:text-text"
        >
          <X className="h-5 w-5" />
        </button>

        {sent ? (
          <div className="flex flex-col items-center gap-4 py-6 text-center">
            <p className="text-text">
              Request sent to {advocate.name}. You'll be notified once they respond.
            </p>
            <Button variant="outline" onClick={onClose}>Close</Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div>
              <h3 className="font-display text-xl text-text">Send a case request</h3>
              <p className="mt-1 text-sm text-muted">to {advocate.name}</p>
            </div>

            {error && (
              <p className="rounded-lg border border-admin/30 bg-admin/10 px-3 py-2 text-sm text-admin">
                {error}
              </p>
            )}

            <div>
              <Label htmlFor="case-title">Case type / title</Label>
              <Input
                id="case-title"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Property Dispute"
              />
            </div>

            <div>
              <Label htmlFor="case-description">Details</Label>
              <Textarea
                id="case-description"
                rows={4}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Briefly describe your situation…"
              />
            </div>

            <div>
              <Label>Supporting documents (optional)</Label>
              <input
                type="file"
                multiple
                accept="image/png,image/jpeg,.pdf,.doc,.docx"
                onChange={(e) => setFiles(Array.from(e.target.files || []))}
                className="text-sm text-muted"
              />
            </div>

            <Button type="submit" size="lg" className="mt-2" disabled={sending}>
              {sending ? "Sending…" : "Send request"}
            </Button>
          </form>
        )}
      </Card>
    </div>
  );
}

function FactRow({ icon: Icon, label, value }) {
  if (!value) return null;
  return (
    <div className="flex items-start gap-3 py-2.5">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-cream">
        <Icon className="h-4 w-4 text-ink" strokeWidth={1.75} />
      </span>
      <div>
        <p className="text-xs text-muted-2">{label}</p>
        <p className="text-sm font-medium text-text">{value}</p>
      </div>
    </div>
  );
}

export function AdvocateDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [advocate, setAdvocate] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showRequest, setShowRequest] = useState(false);

  useEffect(() => {
    setLoading(true);
    publicApi
      .getAdvocate(id)
      .then((res) => setAdvocate(res.data.advocate))
      .catch(() => setError("Advocate not found."))
      .finally(() => setLoading(false));
  }, [id]);

  const photo = advocate ? resolveUploadUrl(advocate.photo_url) : null;
  const canRequest = user?.role === "user";

  if (loading) {
    return (
      <div>
        <Navbar />
        <p className="mx-auto max-w-5xl px-6 py-16 text-sm text-muted">Loading…</p>
      </div>
    );
  }

  if (error || !advocate) {
    return (
      <div>
        <Navbar />
        <p className="mx-auto max-w-5xl px-6 py-16 text-sm text-muted">
          {error || "Advocate not found."}
        </p>
      </div>
    );
  }

  return (
    <div>
      <Navbar />

      {/* Hero — mirrors a classic lawyer-profile header: dark panel, name +
          title in serif, a short intro, primary CTA, and a large photo. */}
      <section className="bg-ink">
        <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 px-6 py-14 sm:py-16 lg:grid-cols-2 lg:gap-12 lg:px-10 lg:py-20">
          <div className="text-center lg:text-left">
            <div className="mx-auto mb-4 hidden h-0.5 w-10 bg-brass lg:mx-0 lg:block" />
            <h1 className="font-display text-3xl leading-tight text-paper sm:text-4xl lg:text-5xl">
              I'm {advocate.name},
              <br />
              <span className="text-brass">{advocate.designation || "Advocate"}</span>
            </h1>
            <p className="mx-auto mt-5 max-w-md text-sm leading-relaxed text-paper/70 lg:mx-0">
              {advocate.bio
                ? advocate.bio.length > 160 ? `${advocate.bio.slice(0, 160)}…` : advocate.bio
                : "Experienced legal counsel ready to help with your case."}
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3 lg:justify-start">
              {canRequest ? (
                <Button size="lg" className="bg-brass text-ink hover:bg-brass-soft" onClick={() => setShowRequest(true)}>
                  Send Case Request
                </Button>
              ) : !user ? (
                <Link to="/login">
                  <Button size="lg" className="bg-brass text-ink hover:bg-brass-soft">
                    Log in to Send a Request
                  </Button>
                </Link>
              ) : null}
              <a href="#about">
                <Button size="lg" variant="outline" className="border-paper/30 bg-transparent text-paper hover:bg-paper/10">
                  View Details
                </Button>
              </a>
            </div>
          </div>

          <div className="relative mx-auto aspect-[4/5] w-full max-w-sm overflow-hidden rounded-3xl border border-paper/10 bg-ink-2 shadow-2xl">
            {photo ? (
              <img src={photo} alt={advocate.name} className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-6xl font-semibold text-paper/25">
                {advocate.name?.[0] ?? "?"}
              </div>
            )}
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-5xl px-4 sm:px-6" id="about">
        <div className="rounded-t-3xl bg-surface px-5 pt-8 shadow-sm sm:px-10">
          <div className="flex flex-wrap items-center justify-center gap-2 lg:justify-start">
            <span className="inline-flex items-center gap-1 rounded-full bg-advocate/10 px-2.5 py-0.5 text-xs font-medium text-advocate">
              <ShieldCheck className="h-3.5 w-3.5" strokeWidth={2} />
              Verified Advocate
            </span>
          </div>

          {/* Stats strip */}
          <div className="mt-6 grid grid-cols-3 gap-3 border-t border-border pt-6">
            <div className="text-center">
              <p className="font-display text-2xl text-text">
                {advocate.experience_years ? `${advocate.experience_years}+` : "—"}
              </p>
              <p className="text-xs text-muted-2">Years Experience</p>
            </div>
            <div className="border-x border-border text-center">
              <p className="font-display text-2xl text-text">{advocate.practice_areas?.length || 0}</p>
              <p className="text-xs text-muted-2">Practice Areas</p>
            </div>
            <div className="text-center">
              <p className="truncate font-display text-2xl text-text" title={advocate.court_name}>
                {advocate.court_name ? advocate.court_name.split(" ")[0] : "—"}
              </p>
              <p className="text-xs text-muted-2">Primary Court</p>
            </div>
          </div>

          {/* Body */}
          <div className="grid grid-cols-1 gap-8 pb-16 pt-8 lg:grid-cols-3">
            <div className="flex flex-col gap-8 lg:col-span-2">
              {advocate.bio && (
                <section>
                  <h2 className="flex items-center gap-2 font-display text-lg text-text">
                    <Info className="h-4.5 w-4.5 text-muted-2" strokeWidth={1.75} />
                    About
                  </h2>
                  <div className="mt-2 h-px bg-border" />
                  <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-text">
                    {advocate.bio}
                  </p>
                </section>
              )}

              {advocate.practice_areas?.length > 0 && (
                <section>
                  <h2 className="flex items-center gap-2 font-display text-lg text-text">
                    <Scale className="h-4.5 w-4.5 text-muted-2" strokeWidth={1.75} />
                    Practice Areas
                  </h2>
                  <div className="mt-2 h-px bg-border" />
                  <div className="mt-4 flex flex-wrap gap-2">
                    {advocate.practice_areas.map((area) => (
                      <span
                        key={area}
                        className="rounded-full border border-border bg-surface-2 px-3.5 py-1.5 text-xs font-medium text-text"
                      >
                        {area}
                      </span>
                    ))}
                  </div>
                </section>
              )}
            </div>

            {/* Sidebar */}
            <aside className="lg:sticky lg:top-20 lg:self-start">
              <Card className="p-5">
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-2">
                  Advocate Details
                </p>
                <FactRow icon={GraduationCap} label="Experience" value={advocate.experience_years ? `${advocate.experience_years}+ years` : null} />
                <FactRow icon={Briefcase} label="Court" value={advocate.court_name} />
                <FactRow
                  icon={MapPin}
                  label="Location"
                  value={[advocate.district, advocate.division].filter(Boolean).join(", ") || advocate.location}
                />
                <FactRow icon={IdCard} label="Bar number" value={advocate.bar_number} />

                <div className="mt-4">
                  {canRequest ? (
                    <Button size="lg" className="w-full" onClick={() => setShowRequest(true)}>
                      Send Case Request
                    </Button>
                  ) : !user ? (
                    <>
                      <Button size="lg" className="w-full" disabled>
                        Send Case Request
                      </Button>
                      <p className="mt-3 text-center text-sm text-muted sm:text-left">
                        <Link to="/login" className="font-medium text-ink hover:underline">
                          Log in
                        </Link>{" "}
                        as a client to send a case request.
                      </p>
                    </>
                  ) : (
                    <p className="text-center text-xs text-muted-2 sm:text-left">
                      Only client accounts can send case requests.
                    </p>
                  )}
                </div>
              </Card>
            </aside>
          </div>
        </div>
      </div>

      {showRequest && (
        <CaseRequestModal advocate={advocate} onClose={() => setShowRequest(false)} />
      )}
    </div>
  );
}
