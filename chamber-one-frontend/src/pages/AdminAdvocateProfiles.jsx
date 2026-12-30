import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CheckCircle2, Search, UploadCloud, UserCog } from "lucide-react";

import { Navbar } from "@/components/Navbar";
import { DashboardShell } from "@/components/DashboardShell";
import { useAuth } from "@/context/AuthContext";
import { adminApi, publicApi, resolveUploadUrl } from "@/lib/api";
import { fieldClass } from "@/lib/caseFormat";
import { Avatar, EmptyState, PageHeader, StatusBadge, Switch } from "@/components/ui/kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

const FIELDS = [
  ["designation", "Designation", "Senior Advocate, Supreme Court"],
  ["bar_number", "Bar number", "e.g. 12345"],
  ["phone", "Phone", "+8801…"],
  ["court_name", "Court", "Dhaka District Court"],
  ["location", "Chamber / location", "Dhaka Judge Court"],
  ["district", "District", "Dhaka"],
  ["division", "Division", "Dhaka"],
];

const toForm = (a) => ({
  designation: a.designation || "",
  bar_number: a.bar_number || "",
  phone: a.phone || "",
  court_name: a.court_name || "",
  location: a.location || "",
  district: a.district || "",
  division: a.division || "",
  experience_years: a.experience_years ?? "",
  visiting_fee: a.visiting_fee ?? "",
  bio: a.bio || "",
  practice_areas: a.practice_areas || [],
});

// Admin → "Upload Advocate Profile": pick an advocate, upload their photo, edit their
// details and practice areas, and publish the profile on the home page.
export function AdminAdvocateProfiles() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const [params, setParams] = useSearchParams();

  const [advocates, setAdvocates] = useState([]);
  const [areas, setAreas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState(params.get("advocate"));

  const [form, setForm] = useState(null);
  const [photo, setPhoto] = useState(null);
  const [photoUrl, setPhotoUrl] = useState("");
  const [publish, setPublish] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const fileInput = useRef(null);

  const selected = advocates.find((a) => a.id === selectedId) || null;

  function load() {
    return adminApi
      .listAdvocates()
      .then((res) => setAdvocates(res.data.advocates || []))
      .catch((err) => setError(err.response?.data?.message || "Couldn't load advocates."));
  }

  useEffect(() => {
    if (!isAdmin) return;
    publicApi.getCategories().then((res) => setAreas(res.data.categories || [])).catch(() => {});
    load().finally(() => setLoading(false));
  }, [isAdmin]);

  // Load the chosen advocate into the form.
  useEffect(() => {
    if (!selected) return setForm(null);
    setForm(toForm(selected));
    setPhoto(null);
    setPhotoUrl("");
    setPublish(selected.profile_status !== "approved" || selected.status !== "approved" ? true : true);
    setError("");
    setSaved("");
    // only when the chosen advocate changes — not on every background reload
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, advocates.length]);

  useEffect(() => () => photoUrl && URL.revokeObjectURL(photoUrl), [photoUrl]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return advocates.filter((a) => !q || [a.name, a.email, a.designation].some((v) => v?.toLowerCase().includes(q)));
  }, [advocates, query]);

  function choose(id) {
    setSelectedId(id);
    setParams(id ? { advocate: id } : {}, { replace: true });
  }

  function pickPhoto(f) {
    if (!f) return;
    if (!/\.(jpe?g|png)$/i.test(f.name)) return setError("Photo must be a jpg or png.");
    if (f.size > 10 * 1024 * 1024) return setError("Photo can be up to 10 MB.");
    setError("");
    setPhoto(f);
    setPhotoUrl(URL.createObjectURL(f));
  }

  const set = (key, value) => {
    setSaved("");
    setForm((f) => ({ ...f, [key]: value }));
  };
  const toggleArea = (area) =>
    set("practice_areas", form.practice_areas.includes(area) ? form.practice_areas.filter((a) => a !== area) : [...form.practice_areas, area]);

  async function handleSave(e) {
    e.preventDefault();
    setError("");
    setSaved("");
    if (form.experience_years !== "" && (!Number.isInteger(Number(form.experience_years)) || Number(form.experience_years) < 0))
      return setError("Experience must be a whole number of years.");

    const data = new FormData();
    for (const [key] of FIELDS) data.append(key, form[key]);
    data.append("bio", form.bio);
    if (form.experience_years !== "") data.append("experience_years", String(form.experience_years));
    if (form.visiting_fee !== "") {
      if (!Number.isFinite(Number(form.visiting_fee)) || Number(form.visiting_fee) < 0)
        return setError("Visiting fee must be a number, 0 or more.");
      data.append("visiting_fee", String(form.visiting_fee));
    }
    if (form.practice_areas.length) data.append("practice_areas", form.practice_areas.join(","));
    if (photo) data.append("photo", photo);
    data.append("publish", publish ? "true" : "false");

    setSaving(true);
    try {
      await adminApi.editAdvocate(selected.id, data);
      await load();
      setSaved(publish ? "Saved. The profile is live on the home page." : "Saved.");
      setPhoto(null);
      setPhotoUrl("");
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't save the profile.");
    } finally {
      setSaving(false);
    }
  }

  if (!isAdmin) {
    return (
      <div>
        <Navbar />
        <div className="mx-auto max-w-md px-6 py-16 text-center">
          <p className="text-text">This page is for admin accounts only.</p>
          <Link to="/login" className="mt-4 inline-block">
            <Button variant="outline">Log in</Button>
          </Link>
        </div>
      </div>
    );
  }

  const statusKey = (a) => (a.status === "rejected" || a.profile_status === "rejected" ? "rejected" : a.status === "pending" ? "pending" : a.profile_status === "approved" ? "completed" : "pending");
  const statusLabel = (a) =>
    a.status === "rejected" || a.profile_status === "rejected" ? "Rejected" : a.status === "pending" ? "Account pending" : a.profile_status === "approved" ? "Live" : "Profile pending";

  return (
    <DashboardShell>
      <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8">
        <PageHeader
          icon={UserCog}
          title="Upload Advocate Profile"
          subtitle="Add a photo, details and practice areas for an advocate and publish them on the home page."
        />

        <div className="mt-8 grid items-start gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
          {/* ── Advocate list ── */}
          <aside className="overflow-hidden rounded-2xl border border-border bg-surface shadow-sm lg:sticky lg:top-6">
            <div className="border-b border-border p-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-2" />
                <Input className="h-10 pl-9" placeholder="Search advocates…" value={query} onChange={(e) => setQuery(e.target.value)} />
              </div>
            </div>
            <div className="max-h-[620px] overflow-y-auto">
              {loading ? (
                <p className="p-5 text-sm text-muted">Loading…</p>
              ) : filtered.length === 0 ? (
                <p className="p-5 text-sm text-muted">No advocates found.</p>
              ) : (
                filtered.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => choose(a.id)}
                    aria-current={a.id === selectedId ? "true" : undefined}
                    className={cn(
                      "flex w-full items-center gap-3 border-b border-border px-4 py-3.5 text-left transition-colors last:border-b-0",
                      a.id === selectedId ? "bg-ink text-paper" : "hover:bg-surface-2/60"
                    )}
                  >
                    <Avatar name={a.name} src={resolveUploadUrl(a.photo_url)} size="md" className={a.id === selectedId ? "ring-paper/20" : ""} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{a.name}</span>
                      <span className={cn("block truncate text-xs", a.id === selectedId ? "text-paper/70" : "text-muted")}>
                        {a.designation || a.email}
                      </span>
                    </span>
                    <StatusBadge status={statusKey(a)} label={statusLabel(a)} onDark={a.id === selectedId} />
                  </button>
                ))
              )}
            </div>
          </aside>

          {/* ── Editor ── */}
          {!selected || !form ? (
            <EmptyState icon={UserCog} title="Choose an advocate">
              Pick someone from the list to edit their profile.
            </EmptyState>
          ) : (
            <form onSubmit={handleSave} className="space-y-6 rounded-2xl border border-border bg-surface p-6 shadow-sm">
              <div className="flex flex-wrap items-center gap-5">
                <div className="relative">
                  <Avatar name={selected.name} src={photoUrl || resolveUploadUrl(selected.photo_url)} size="lg" className="h-24 w-24 text-2xl" />
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="truncate text-lg font-semibold text-text">{selected.name}</h2>
                  <p className="truncate text-sm text-muted">{selected.email}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <Button type="button" size="sm" variant="outline" className="gap-2" onClick={() => fileInput.current?.click()}>
                      <UploadCloud className="h-4 w-4" />
                      {photo ? "Change photo" : "Upload photo"}
                    </Button>
                    {photo && <span className="text-xs text-muted">{photo.name}</span>}
                    <input
                      ref={fileInput}
                      type="file"
                      accept=".jpg,.jpeg,.png"
                      aria-label="Advocate photo"
                      className="hidden"
                      onChange={(e) => {
                        pickPhoto(e.target.files?.[0]);
                        e.target.value = "";
                      }}
                    />
                  </div>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                {FIELDS.map(([key, label, placeholder]) => (
                  <div key={key}>
                    <label htmlFor={`f-${key}`} className="mb-1.5 block text-xs font-medium text-muted">
                      {label}
                    </label>
                    <Input id={`f-${key}`} className="h-10" value={form[key]} placeholder={placeholder} onChange={(e) => set(key, e.target.value)} />
                  </div>
                ))}
                <div>
                  <label htmlFor="f-exp" className="mb-1.5 block text-xs font-medium text-muted">
                    Experience (years)
                  </label>
                  <input
                    id="f-exp"
                    type="number"
                    min="0"
                    className={cn(fieldClass, "w-full")}
                    value={form.experience_years}
                    onChange={(e) => set("experience_years", e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="f-fee" className="mb-1.5 block text-xs font-medium text-muted">
                    Visiting fee (৳) <span className="text-muted-2">· private, not shown to clients</span>
                  </label>
                  <input
                    id="f-fee"
                    type="number"
                    min="0"
                    step="50"
                    className={cn(fieldClass, "w-full")}
                    value={form.visiting_fee}
                    onChange={(e) => set("visiting_fee", e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="f-bio" className="mb-1.5 block text-xs font-medium text-muted">
                  Bio
                </label>
                <Textarea id="f-bio" rows={4} value={form.bio} onChange={(e) => set("bio", e.target.value)} placeholder="A few lines about the advocate's practice." />
              </div>

              <div>
                <p className="mb-2 text-xs font-medium text-muted">
                  Practice areas <span className="text-muted-2">· {form.practice_areas.length} selected</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  {areas.map((area) => {
                    const on = form.practice_areas.includes(area);
                    return (
                      <button
                        key={area}
                        type="button"
                        aria-pressed={on}
                        onClick={() => toggleArea(area)}
                        className={cn(
                          "rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors",
                          on ? "bg-ink text-paper" : "border border-border bg-surface text-text hover:bg-surface-2"
                        )}
                      >
                        {area}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 rounded-xl border border-border bg-surface-2/60 px-4 py-3.5">
                <div>
                  <p className="text-sm font-semibold text-text">Publish on the home page</p>
                  <p className="text-xs text-muted">Approves the account and shows this profile under "Meet Our Advocates".</p>
                </div>
                <Switch checked={publish} onChange={setPublish} label="Publish on the home page" />
              </div>

              {error && (
                <p role="alert" className="rounded-lg border border-admin/30 bg-admin/10 px-3 py-2 text-sm text-admin">
                  {error}
                </p>
              )}
              {saved && (
                <p className="flex items-center gap-2 rounded-lg border border-advocate/30 bg-advocate/10 px-3 py-2 text-sm text-[#23794b]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" /> {saved}
                </p>
              )}

              <div className="flex justify-end">
                <Button type="submit" size="lg" disabled={saving}>
                  {saving ? "Saving…" : "Save profile"}
                </Button>
              </div>
            </form>
          )}
        </div>
      </div>
    </DashboardShell>
  );
}
