import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CheckCircle2, Film, Image as ImageIcon, Newspaper, Pencil, PenSquare, Trash2, UploadCloud, X } from "lucide-react";

import { Navbar } from "@/components/Navbar";
import { DashboardShell } from "@/components/DashboardShell";
import { BlogCard, BlogMedia } from "@/components/blog/BlogCard";
import { EmptyState, PageHeader, ProgressBar, StatCard } from "@/components/ui/kit";
import { useAuth } from "@/context/AuthContext";
import { blogApi, publicApi } from "@/lib/api";
import {
  BLOG_ACCEPT,
  MAX_CAPTION,
  MAX_TITLE,
  fileKind,
  formatLongDate,
  postTitle,
  validateMedia,
} from "@/lib/blogFormat";
import { formatFileSize } from "@/lib/caseFormat";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { fieldClass } from "@/lib/caseFormat";
import { cn } from "@/lib/utils";

// "Upload Blog" for advocates and admins: publish a photo or video with a caption under a
// practice area, see exactly how it will look on the home page, and manage what's published.
export function BlogManager() {
  const { user } = useAuth();
  const allowed = user?.role === "advocate" || user?.role === "admin";
  const isAdmin = user?.role === "admin";

  const [areas, setAreas] = useState([]);
  const [posts, setPosts] = useState([]);
  const [counts, setCounts] = useState({ total: 0, images: 0, videos: 0 });
  const [loading, setLoading] = useState(true);

  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [category, setCategory] = useState("");
  const [title, setTitle] = useState("");
  const [caption, setCaption] = useState("");
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState(0);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState("");
  const [published, setPublished] = useState(null);
  const [confirmId, setConfirmId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [editing, setEditing] = useState(null); // the post being edited, or null when writing a new one
  const input = useRef(null);
  const [params, setParams] = useSearchParams();

  function loadPosts() {
    return blogApi.mine().then((res) => {
      setPosts(res.data.posts || []);
      setCounts(res.data.counts || { total: 0, images: 0, videos: 0 });
    });
  }

  useEffect(() => {
    if (!allowed) return;
    publicApi.getCategories().then((res) => setAreas(res.data.categories || [])).catch(() => {});
    loadPosts().catch(() => {}).finally(() => setLoading(false));
  }, [allowed]);

  // /…/blog?edit=<id> (the Edit button on a post page) opens that post in the form.
  useEffect(() => {
    const id = params.get("edit");
    if (!id || loading) return;
    const post = posts.find((p) => p.id === id);
    if (post) startEdit(post);
    setParams({}, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, posts.length]);

  // Free the object URL when the file changes / the page closes.
  useEffect(() => () => previewUrl && URL.revokeObjectURL(previewUrl), [previewUrl]);

  function pickFile(f) {
    if (!f) return;
    const problem = validateMedia(f);
    if (problem) return setError(problem);
    setError("");
    setPublished(null);
    setFile(f);
    setPreviewUrl(URL.createObjectURL(f));
  }

  function clearFile() {
    setFile(null);
    setPreviewUrl("");
  }

  function startEdit(post) {
    setEditing(post);
    setCategory(post.category);
    setTitle(post.title || "");
    setCaption(post.caption || "");
    clearFile();
    setPublished(null);
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function cancelEdit() {
    setEditing(null);
    clearFile();
    setTitle("");
    setCaption("");
    setCategory("");
    setError("");
  }

  async function handlePublish(e) {
    e.preventDefault();
    setError("");
    if (!editing && !file) return setError("Choose a photo or video to upload.");
    if (!category) return setError("Choose a practice area.");
    if (!caption.trim()) return setError("Add a caption.");

    const form = new FormData();
    if (file) form.append("media", file);
    form.append("category", category);
    form.append("caption", caption.trim());
    // When editing, always send the title so clearing it actually clears it.
    if (editing || title.trim()) form.append("title", title.trim());

    setPublishing(true);
    setProgress(0);
    try {
      const res = editing ? await blogApi.update(editing.id, form, setProgress) : await blogApi.create(form, setProgress);
      setPublished(res.data.post);
      setEditing(null);
      clearFile();
      setTitle("");
      setCaption("");
      setCategory("");
      await loadPosts();
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't publish. Please try again.");
    } finally {
      setPublishing(false);
    }
  }

  async function handleDelete(id) {
    setDeletingId(id);
    setError("");
    try {
      await blogApi.remove(id);
      setConfirmId(null);
      if (editing?.id === id) cancelEdit();
      await loadPosts();
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't delete the post.");
    } finally {
      setDeletingId(null);
    }
  }

  if (!allowed) {
    return (
      <div>
        <Navbar />
        <div className="mx-auto max-w-md px-6 py-16 text-center">
          <p className="text-text">This page is for advocate and admin accounts.</p>
          <Link to="/login" className="mt-4 inline-block">
            <Button variant="outline">Log in</Button>
          </Link>
        </div>
      </div>
    );
  }

  // What the card on the home page will look like, built from the form as it stands.
  const kind = file ? fileKind(file) : null;
  const previewPost = {
    id: "preview",
    title: title.trim(),
    caption: caption.trim() || "Your caption appears here…",
    category: category || "Practice area",
    media_type: kind || editing?.media_type || "image",
    media_url: previewUrl || editing?.media_url || "",
    author_name: user.name,
    author_role: user.role,
    author_photo: null,
    created_at: new Date().toISOString(),
  };

  return (
    <DashboardShell>
      <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8">
        <PageHeader
          icon={PenSquare}
          title="Upload Blog"
          subtitle="Share a photo or video with a caption, filed under a practice area. It goes live on the home page straight away."
        />

        <div className="mt-6 grid grid-cols-3 gap-4">
          <StatCard icon={Newspaper} label={isAdmin ? "All posts" : "Your posts"} value={counts.total} />
          <StatCard icon={ImageIcon} tone="blue" label="Photos" value={counts.images} />
          <StatCard icon={Film} tone="amber" label="Videos" value={counts.videos} />
        </div>

        <div className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
          {/* ── Upload form ── */}
          <form onSubmit={handlePublish} className="space-y-5 rounded-2xl border border-border bg-surface p-6 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-semibold text-text">{editing ? "Edit post" : "New post"}</h2>
              {editing && (
                <Button type="button" size="sm" variant="ghost" onClick={cancelEdit}>
                  Cancel editing
                </Button>
              )}
            </div>

            {/* Photo / video */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-text">
                Photo or video{editing && <span className="font-normal text-muted-2"> (leave as it is, or choose a new one to replace it)</span>}
              </label>
              {file ? (
                <div className="flex items-center gap-4 rounded-xl border border-border bg-surface-2/60 p-3">
                  <div className="h-16 w-24 shrink-0 overflow-hidden rounded-lg bg-ink">
                    {kind === "video" ? (
                      <video src={`${previewUrl}#t=0.1`} muted playsInline className="h-full w-full object-cover" />
                    ) : (
                      <img src={previewUrl} alt="" className="h-full w-full object-cover" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-text">{file.name}</p>
                    <p className="text-xs text-muted">
                      {kind === "video" ? "Video" : "Photo"} · {formatFileSize(file.size)}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label="Remove file"
                    onClick={clearFile}
                    className="flex h-8 w-8 items-center justify-center rounded-full text-muted hover:bg-border hover:text-text"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : editing ? (
                <div className="flex items-center gap-4 rounded-xl border border-border bg-surface-2/60 p-3">
                  <BlogMedia post={editing} rounded="rounded-lg" className="h-16 w-24 shrink-0 [&>span]:hidden [&>div]:hidden" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-text">{editing.media_name || "Current file"}</p>
                    <p className="text-xs text-muted">{editing.media_type === "video" ? "Video" : "Photo"} · current</p>
                  </div>
                  <Button type="button" size="sm" variant="outline" onClick={() => input.current?.click()}>
                    Replace
                  </Button>
                </div>
              ) : (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragging(true);
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragging(false);
                    pickFile(e.dataTransfer.files?.[0]);
                  }}
                  onClick={() => input.current?.click()}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && input.current?.click()}
                  className={cn(
                    "flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors",
                    dragging ? "border-ink bg-surface-2" : "border-border bg-surface-2/40 hover:bg-surface-2"
                  )}
                >
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-surface shadow-sm">
                    <UploadCloud className="h-6 w-6 text-ink" strokeWidth={1.6} />
                  </span>
                  <p className="mt-3 text-sm font-medium text-text">Drag a file here, or click to browse</p>
                  <p className="mt-1 text-xs text-muted">JPG, PNG, WEBP up to 10 MB · MP4, WEBM, MOV up to 50 MB</p>
                </div>
              )}
              <input
                ref={input}
                type="file"
                accept={BLOG_ACCEPT}
                aria-label="Choose photo or video"
                className="hidden"
                onChange={(e) => {
                  pickFile(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </div>

            {/* Practice area */}
            <div>
              <label htmlFor="blog-category" className="mb-1.5 block text-sm font-medium text-text">
                Practice area
              </label>
              <select
                id="blog-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className={cn(fieldClass, "h-11 w-full")}
              >
                <option value="">Select a practice area…</option>
                {areas.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>

            {/* Title */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="blog-title" className="text-sm font-medium text-text">
                  Title <span className="font-normal text-muted-2">(optional)</span>
                </label>
                <span className="text-xs text-muted-2">
                  {title.length}/{MAX_TITLE}
                </span>
              </div>
              <Input
                id="blog-title"
                className="h-11"
                maxLength={MAX_TITLE}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="A short headline"
              />
            </div>

            {/* Caption */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="blog-caption" className="text-sm font-medium text-text">
                  Caption
                </label>
                <span className="text-xs text-muted-2">
                  {caption.length}/{MAX_CAPTION}
                </span>
              </div>
              <Textarea
                id="blog-caption"
                rows={5}
                maxLength={MAX_CAPTION}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Tell readers what this is about and why it matters…"
              />
            </div>

            {error && (
              <p role="alert" className="rounded-lg border border-admin/30 bg-admin/10 px-3 py-2 text-sm text-admin">
                {error}
              </p>
            )}
            {published && (
              <p className="flex items-center gap-2 rounded-lg border border-advocate/30 bg-advocate/10 px-3 py-2 text-sm text-[#23794b]">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>
                  Saved. It's live on the home page.{" "}
                  <Link to={`/blog/${published.id}`} className="font-semibold underline underline-offset-2">
                    View post
                  </Link>
                </span>
              </p>
            )}

            {publishing && (
              <div>
                <div className="mb-1.5 flex justify-between text-xs text-muted">
                  <span>Uploading…</span>
                  <span>{progress}%</span>
                </div>
                <ProgressBar value={progress} />
              </div>
            )}

            <Button type="submit" size="lg" className="w-full gap-2" disabled={publishing}>
              <UploadCloud className="h-4 w-4" />
              {publishing ? (editing ? "Saving…" : "Publishing…") : editing ? "Save changes" : "Publish post"}
            </Button>
          </form>

          {/* ── Live preview ── */}
          <div className="lg:sticky lg:top-6">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted">Live preview · as it appears on the home page</p>
            {file || editing ? (
              <BlogCard post={previewPost} preview />
            ) : (
              <div className="rounded-2xl border border-dashed border-border bg-surface/60 px-6 py-16 text-center">
                <Newspaper className="mx-auto h-8 w-8 text-muted-2" strokeWidth={1.5} />
                <p className="mt-3 text-sm text-muted">Choose a photo or video to see your post take shape.</p>
              </div>
            )}
          </div>
        </div>

        {/* ── Existing posts ── */}
        <section className="mt-12">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-muted">
            {isAdmin ? "All published posts" : "Your published posts"}
          </h2>
          {loading ? (
            <p className="text-sm text-muted">Loading…</p>
          ) : posts.length === 0 ? (
            <EmptyState icon={Newspaper} title="Nothing published yet">
              Your first post will appear here, and on the home page.
            </EmptyState>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
              {posts.map((p) => (
                <div key={p.id} data-post-row className="flex items-center gap-4 border-b border-border px-4 py-3.5 last:border-b-0">
                  <BlogMedia post={p} rounded="rounded-xl" className="hidden h-16 w-24 shrink-0 sm:block [&>span]:hidden [&>div]:hidden" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-text">{postTitle(p)}</p>
                    <p className="mt-0.5 truncate text-xs text-muted">
                      {p.category} · {p.media_type === "video" ? "Video" : "Photo"} · {formatLongDate(p.created_at)}
                      {isAdmin && ` · ${p.author_role === "admin" ? "Admin" : `Adv. ${p.author_name}`}`}
                    </p>
                  </div>
                  <Link to={`/blog/${p.id}`} className="text-xs font-medium text-ink hover:underline">
                    View
                  </Link>
                  <button
                    type="button"
                    aria-label={`Edit ${postTitle(p)}`}
                    onClick={() => startEdit(p)}
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-2 transition-colors hover:bg-tint hover:text-ink"
                  >
                    <Pencil className="h-4 w-4" strokeWidth={1.7} />
                  </button>
                  {confirmId === p.id ? (
                    <div className="flex items-center gap-1.5">
                      <Button size="sm" variant="danger" disabled={deletingId === p.id} onClick={() => handleDelete(p.id)}>
                        {deletingId === p.id ? "Deleting…" : "Confirm delete"}
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setConfirmId(null)}>
                        Cancel
                      </Button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      aria-label={`Delete ${postTitle(p)}`}
                      onClick={() => setConfirmId(p.id)}
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-2 transition-colors hover:bg-admin/10 hover:text-admin"
                    >
                      <Trash2 className="h-4 w-4" strokeWidth={1.7} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </DashboardShell>
  );
}
