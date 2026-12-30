import { useEffect, useMemo, useState } from "react";
import {
  Camera,
  MapPin,
  Map,
  Globe2,
  Phone,
  IdCard,
  Briefcase,
  Scale,
  FileText,
  UserRound,
  Building2,
  CheckCircle2,
  Clock3,
  AlertCircle,
  ChevronRight,
  ShieldCheck,
  Banknote,
  EyeOff,
} from "lucide-react";

import { Navbar } from "@/components/Navbar";
import { DashboardShell } from "@/components/DashboardShell";
import { useAuth } from "@/context/AuthContext";
import {
  advocateApi,
  publicApi,
  resolveUploadUrl,
} from "@/lib/api";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const emptyForm = {
  designation: "",
  practice_areas: [],
  location: "",
  district: "",
  division: "",
  bio: "",
  experience_years: "",
  court_name: "",
  bar_number: "",
  phone: "",
  visiting_fee: "",
};


const statusCopy = {
  pending: {
    label: "Pending review",
    description:
      "Your profile isn't published yet. Save it once and it goes live straight away.",
    tone: "text-brass",
    bg: "bg-brass/10",
    border: "border-brass/30",
    icon: Clock3,
  },

  approved: {
    label: "Profile is live",
    description:
      "Your profile has been approved and is visible on the homepage.",
    tone: "text-advocate",
    bg: "bg-advocate/10",
    border: "border-advocate/30",
    icon: CheckCircle2,
  },

  rejected: {
    label: "Changes requested",
    description:
      "Please review your profile information and save it again. It goes live as soon as you save.",
    tone: "text-admin",
    bg: "bg-admin/10",
    border: "border-admin/30",
    icon: AlertCircle,
  },
};

/* -----------------------------------------------------------
   Reusable field
----------------------------------------------------------- */

function IconField({
  icon: Icon,
  label,
  children,
  textarea = false,
  required = false,
}) {
  return (
    <div
      className={`relative rounded-xl border border-border bg-paper px-4 transition-colors focus-within:border-ink/50 ${
        textarea ? "pb-3 pt-5" : "py-3"
      }`}
    >
      <span className="absolute -top-2.5 left-3 bg-paper px-1.5 text-xs text-muted-2">
        {label}
        {required && <span className="ml-0.5 text-admin">*</span>}
      </span>

      <div
        className={`flex gap-3 ${
          textarea ? "items-start" : "items-center"
        }`}
      >
        <Icon
          className="h-4.5 w-4.5 shrink-0 text-ink"
          strokeWidth={1.75}
        />

        {children}
      </div>
    </div>
  );
}

const bareInput =
  "min-w-0 flex-1 bg-transparent text-sm text-text placeholder:text-muted-2 outline-none";

function SectionHeader({
  icon: Icon,
  title,
  description,
}) {
  return (
    <div className="mb-5 flex items-start gap-3">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface-2">
        <Icon
          className="h-4.5 w-4.5 text-ink"
          strokeWidth={1.75}
        />
      </div>

      <div>
        <h2 className="text-sm font-semibold text-text">
          {title}
        </h2>

        {description && (
          <p className="mt-0.5 text-xs leading-5 text-muted">
            {description}
          </p>
        )}
      </div>
    </div>
  );
}

/* -----------------------------------------------------------
   Main component
----------------------------------------------------------- */

export function AdvocateProfile() {
  const { user } = useAuth();

  const [form, setForm] = useState(emptyForm);
  const [categories, setCategories] = useState([]);
  const [photoFile, setPhotoFile] = useState(null);
  const [photoUrl, setPhotoUrl] = useState(null);
  const [profileStatus, setProfileStatus] = useState(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  /* ---------------------------------------------------------
     Load categories
  --------------------------------------------------------- */

  useEffect(() => {
    publicApi
      .getCategories()
      .then((res) => {
        setCategories(res.data.categories || []);
      })
      .catch(() => {
        setCategories([]);
      });
  }, []);

  /* ---------------------------------------------------------
     Load advocate profile
  --------------------------------------------------------- */

  useEffect(() => {
    if (!user) return;

    if (user.role !== "advocate") {
      setLoading(false);
      return;
    }

    advocateApi
      .getMyProfile()
      .then((res) => {
        const p = res.data.profile;

        if (!p) return;

        setForm({
          designation: p.designation || "",
          practice_areas: p.practice_areas || [],
          location: p.location || "",
          district: p.district || "",
          division: p.division || "",
          bio: p.bio || "",
          experience_years: p.experience_years ?? "",
          court_name: p.court_name || "",
          bar_number: p.bar_number || "",
          phone: p.phone || "",
          visiting_fee: p.visiting_fee ?? "",
        });

        setPhotoUrl(resolveUploadUrl(p.photo_url));
        setProfileStatus(p.profile_status);
      })
      .catch(() => {
        setError("Couldn't load your profile.");
      })
      .finally(() => {
        setLoading(false);
      });
  }, [user]);

  /* ---------------------------------------------------------
     Photo preview
  --------------------------------------------------------- */

  const photoPreview = useMemo(() => {
    if (!photoFile) return null;

    return URL.createObjectURL(photoFile);
  }, [photoFile]);

  useEffect(() => {
    return () => {
      if (photoPreview) {
        URL.revokeObjectURL(photoPreview);
      }
    };
  }, [photoPreview]);

  /* ---------------------------------------------------------
     Form helpers
  --------------------------------------------------------- */

  function update(field) {
    return (e) => {
      setForm((current) => ({
        ...current,
        [field]: e.target.value,
      }));

      setSaved(false);
    };
  }

  function toggleArea(area) {
    setForm((current) => ({
      ...current,
      practice_areas: current.practice_areas.includes(area)
        ? current.practice_areas.filter((a) => a !== area)
        : [...current.practice_areas, area],
    }));

    setSaved(false);
  }

  /* ---------------------------------------------------------
     Submit
  --------------------------------------------------------- */

  async function handleSubmit(e) {
    e.preventDefault();

    setError("");
    setSaved(false);
    setSaving(true);

    if (form.visiting_fee !== "" && (!Number.isFinite(Number(form.visiting_fee)) || Number(form.visiting_fee) < 0)) {
      setSaving(false);
      setError("Visiting fee must be a number, 0 or more.");
      return;
    }

    try {
      let payload;

      if (photoFile) {
        payload = new FormData();

        Object.entries(form).forEach(([key, value]) => {
          if (key === "practice_areas") {
            payload.append(key, value.join(","));
          } else {
            payload.append(key, value);
          }
        });

        payload.append("photo", photoFile);
      } else {
        payload = form;
      }

      const res = await advocateApi.updateProfile(payload);

      setProfileStatus(
        res.data.profile.profile_status
      );

      setSaved(true);
      setPhotoFile(null);

      if (res.data.profile.photo_url) {
        setPhotoUrl(
          resolveUploadUrl(
            res.data.profile.photo_url
          )
        );
      }

      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Couldn't save your profile."
      );
    } finally {
      setSaving(false);
    }
  }

  const status =
    profileStatus &&
    statusCopy[profileStatus];

  /* ---------------------------------------------------------
     Non-advocate
  --------------------------------------------------------- */

  if (user && user.role !== "advocate") {
    return (
      <div>
        <Navbar />

        <div className="mx-auto max-w-md px-6 py-16 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-surface-2">
            <ShieldCheck
              className="h-5 w-5 text-muted"
              strokeWidth={1.75}
            />
          </div>

          <p className="mt-4 text-sm font-medium text-text">
            Advocate access required
          </p>

          <p className="mt-1 text-sm leading-6 text-muted">
            This page is available only for advocate accounts.
          </p>
        </div>
      </div>
    );
  }

  /* ---------------------------------------------------------
     Main
  --------------------------------------------------------- */

  return (
    <DashboardShell>
      <div className="w-full px-6 py-8 sm:px-8 lg:px-10">
        {/* Page header */}
        <div className="mx-auto max-w-5xl">
          <div className="border-b border-border pb-6">
            <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
              <div>
                <div className="mb-2 flex items-center gap-2 text-xs font-medium text-muted">
                  <span>Profile</span>

                  <ChevronRight
                    className="h-3.5 w-3.5"
                    strokeWidth={1.75}
                  />

                  <span className="text-ink">
                    Edit profile
                  </span>
                </div>

                <h1 className="font-display text-2xl text-text sm:text-3xl">
                  Professional Profile
                </h1>

                <p className="mt-1.5 max-w-2xl text-sm leading-6 text-muted">
                  Keep your professional information accurate so
                  clients can understand your experience and
                  areas of practice.
                </p>
              </div>

              <div className="flex items-center gap-2 text-xs text-muted">
                <ShieldCheck
                  className="h-4 w-4 text-advocate"
                  strokeWidth={1.75}
                />
                <span>Advocate account</span>
              </div>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="mx-auto max-w-5xl py-16 text-center">
            <p className="text-sm text-muted">
              Loading profile…
            </p>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="mx-auto mt-7 max-w-5xl"
          >
            {/* Status */}
            {(status || saved || error) && (
              <div className="mb-6 space-y-3">
                {status && (
                  <div
                    className={`flex items-start gap-3 rounded-xl border px-4 py-3.5 ${status.bg} ${status.border}`}
                  >
                    <status.icon
                      className={`mt-0.5 h-4.5 w-4.5 shrink-0 ${status.tone}`}
                      strokeWidth={1.75}
                    />

                    <div>
                      <p
                        className={`text-sm font-semibold ${status.tone}`}
                      >
                        {status.label}
                      </p>

                      <p className="mt-0.5 text-xs leading-5 text-muted">
                        {status.description}
                      </p>
                    </div>
                  </div>
                )}

                {saved && (
                  <div className="flex items-center gap-2 rounded-xl border border-advocate/30 bg-advocate/10 px-4 py-3 text-sm text-advocate">
                    <CheckCircle2
                      className="h-4 w-4 shrink-0"
                      strokeWidth={1.75}
                    />

                    <span>
                      Profile saved. Your changes are live now.
                    </span>
                  </div>
                )}

                {error && (
                  <div className="flex items-center gap-2 rounded-xl border border-admin/30 bg-admin/10 px-4 py-3 text-sm text-admin">
                    <AlertCircle
                      className="h-4 w-4 shrink-0"
                      strokeWidth={1.75}
                    />

                    <span>{error}</span>
                  </div>
                )}
              </div>
            )}

            {/* Profile photo + basic information */}
            <section className="rounded-2xl border border-border bg-paper p-5 sm:p-6">
              <SectionHeader
                icon={UserRound}
                title="Basic information"
                description="Your name and professional identity."
              />

              <div className="grid gap-6 lg:grid-cols-[180px_1fr]">
                {/* Photo */}
                <div className="flex flex-col items-center">
                  <label
                    htmlFor="photo-upload"
                    className="group relative cursor-pointer"
                  >
                    <div className="h-32 w-32 overflow-hidden rounded-full border border-border bg-surface-2 shadow-sm">
                      {photoPreview ? (
                        <img
                          src={photoPreview}
                          alt=""
                          className="h-full w-full object-cover"
                        />
                      ) : photoUrl ? (
                        <img
                          src={photoUrl}
                          alt=""
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-4xl font-semibold text-muted-2">
                          {user?.name?.[0] ?? "?"}
                        </div>
                      )}
                    </div>

                    <span className="absolute bottom-1 right-1 flex h-9 w-9 items-center justify-center rounded-full border-2 border-paper bg-advocate text-paper shadow-sm transition-transform group-hover:scale-105">
                      <Camera
                        className="h-4 w-4"
                        strokeWidth={2}
                      />
                    </span>

                    <input
                      id="photo-upload"
                      type="file"
                      accept="image/png,image/jpeg"
                      onChange={(e) =>
                        setPhotoFile(
                          e.target.files?.[0] || null
                        )
                      }
                      className="hidden"
                    />
                  </label>

                  <p className="mt-3 text-center text-xs font-medium text-text">
                    Profile photo
                  </p>

                  <p className="mt-1 text-center text-[11px] leading-4 text-muted-2">
                    JPG or PNG
                  </p>
                </div>

                {/* Basic fields */}
                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <Label>Name</Label>

                    <Input
                      value={user?.name || ""}
                      disabled
                      className="mt-1.5"
                    />

                    <p className="mt-1.5 text-[11px] text-muted-2">
                      Your account name cannot be changed here.
                    </p>
                  </div>

                  <div>
                    <Label htmlFor="designation">
                      Designation
                    </Label>

                    <Input
                      id="designation"
                      value={form.designation}
                      onChange={update("designation")}
                      placeholder="e.g. Advocate"
                      className="mt-1.5"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <IconField
                      icon={IdCard}
                      label="Bar Number"
                      required
                    >
                      <input
                        className={bareInput}
                        value={form.bar_number}
                        onChange={update("bar_number")}
                        placeholder="Enter your bar number"
                      />
                    </IconField>
                  </div>
                </div>
              </div>
            </section>

            {/* Professional information */}
            <section className="mt-6 rounded-2xl border border-border bg-paper p-5 sm:p-6">
              <SectionHeader
                icon={Briefcase}
                title="Professional information"
                description="Details about your legal practice and experience."
              />

              <div className="grid gap-5 md:grid-cols-2">
                <IconField
                  icon={Briefcase}
                  label="Experience"
                >
                  <input
                    className={bareInput}
                    type="number"
                    min="0"
                    value={form.experience_years}
                    onChange={update("experience_years")}
                    placeholder="Years of experience"
                  />

                  <span className="shrink-0 text-xs text-muted-2">
                    years
                  </span>
                </IconField>

                <IconField icon={Scale} label="Court">
                  <input
                    className={bareInput}
                    value={form.court_name}
                    onChange={update("court_name")}
                    placeholder="e.g. Dhaka Judge Court"
                  />
                </IconField>

                <div className="md:col-span-2">
                  <IconField
                    icon={Scale}
                    label="Practice Areas"
                  >
                    <div className="flex min-w-0 flex-1 flex-wrap gap-2">
                      {categories.length === 0 ? (
                        <span className="text-sm text-muted-2">
                          No practice areas available.
                        </span>
                      ) : (
                        categories.map((cat) => {
                          const selected =
                            form.practice_areas.includes(
                              cat
                            );

                          return (
                            <button
                              type="button"
                              key={cat}
                              onClick={() =>
                                toggleArea(cat)
                              }
                              className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-all ${
                                selected
                                  ? "border-ink bg-ink text-paper shadow-sm"
                                  : "border-border bg-paper text-text hover:border-ink/40 hover:bg-surface-2"
                              }`}
                            >
                              {cat}
                            </button>
                          );
                        })
                      )}
                    </div>
                  </IconField>

                  <p className="mt-2 text-[11px] text-muted-2">
                    Select all areas that represent your
                    current practice.
                  </p>
                </div>
              </div>
            </section>

            {/* Fees (private) */}
            <section className="mt-6 rounded-2xl border border-border bg-paper p-5 sm:p-6">
              <SectionHeader
                icon={Banknote}
                title="Visiting fee"
                description="Your usual consultation / visiting fee in BDT."
              />

              <div className="grid gap-5 md:grid-cols-2">
                <IconField icon={Banknote} label="Visiting fee (৳)">
                  <input
                    className={bareInput}
                    type="number"
                    min="0"
                    step="50"
                    inputMode="decimal"
                    value={form.visiting_fee}
                    onChange={update("visiting_fee")}
                    placeholder="e.g. 1500"
                  />
                </IconField>
              </div>

              <p className="mt-3 flex items-center gap-2 text-[11px] text-muted-2">
                <EyeOff className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                Private. Clients never see this on your profile.
              </p>
            </section>

            {/* Location */}
            <section className="mt-6 rounded-2xl border border-border bg-paper p-5 sm:p-6">
              <SectionHeader
                icon={Building2}
                title="Office & location"
                description="Help clients understand where you practice."
              />

              <div className="grid gap-5 md:grid-cols-2">
                <IconField icon={MapPin} label="Location">
                  <input
                    className={bareInput}
                    value={form.location}
                    onChange={update("location")}
                    placeholder="Chamber or office location"
                  />
                </IconField>

                <IconField icon={Map} label="District">
                  <input
                    className={bareInput}
                    value={form.district}
                    onChange={update("district")}
                    placeholder="e.g. Dhaka"
                  />
                </IconField>

                <IconField icon={Globe2} label="Division">
                  <input
                    className={bareInput}
                    value={form.division}
                    onChange={update("division")}
                    placeholder="e.g. Dhaka Division"
                  />
                </IconField>

                <IconField icon={Phone} label="Phone">
                  <input
                    className={bareInput}
                    type="tel"
                    value={form.phone}
                    onChange={update("phone")}
                    placeholder="Professional contact number"
                  />
                </IconField>
              </div>
            </section>

            {/* About */}
            <section className="mt-6 rounded-2xl border border-border bg-paper p-5 sm:p-6">
              <SectionHeader
                icon={FileText}
                title="Professional bio"
                description="Introduce yourself and describe your professional background."
              />

              <IconField
                icon={FileText}
                label="Bio"
                textarea
              >
                <textarea
                  rows={6}
                  maxLength={1000}
                  className={`${bareInput} resize-none leading-6`}
                  value={form.bio}
                  onChange={update("bio")}
                  placeholder="Write a short professional introduction, including your experience, legal background, and areas of practice."
                />
              </IconField>

              <div className="mt-2 flex justify-between gap-4">
                <p className="text-[11px] text-muted-2">
                  Keep your bio clear, professional, and
                  relevant to your legal practice.
                </p>

                <span className="shrink-0 text-[11px] text-muted-2">
                  {form.bio.length}/1000
                </span>
              </div>
            </section>

            {/* Save area */}
            <div className="mt-6 rounded-2xl border border-border bg-surface-2/50 p-5 sm:p-6">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-semibold text-text">
                    Ready to update your profile?
                  </p>

                  <p className="mt-1 max-w-xl text-xs leading-5 text-muted">
                    Changes are published as soon as you save,
                    with no extra admin approval needed.
                  </p>
                </div>

                <Button
                  type="submit"
                  size="lg"
                  className="w-full shrink-0 sm:w-auto"
                  disabled={saving}
                >
                  {saving
                    ? "Saving…"
                    : "Save profile"}
                </Button>
              </div>
            </div>
          </form>
        )}
      </div>
    </DashboardShell>
  );
}