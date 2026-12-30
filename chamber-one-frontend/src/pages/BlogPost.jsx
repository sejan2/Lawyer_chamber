import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Check, Link2, Pencil, Trash2 } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { Navbar } from "@/components/Navbar";
import { SiteFooter } from "@/components/SiteFooter";
import { BlogCard, Byline } from "@/components/blog/BlogCard";
import { blogApi, resolveUploadUrl } from "@/lib/api";
import { isAdminPost, postTitle } from "@/lib/blogFormat";
import { Button } from "@/components/ui/button";

// /blog/:id — one post: the full-size photo or a playable video, the caption, the author and related posts.
export function BlogPost() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    let cancelled = false;
    setData(null);
    setError("");
    blogApi
      .get(id)
      .then((res) => !cancelled && setData(res.data))
      .catch((err) => !cancelled && setError(err.response?.status === 404 ? "This post doesn't exist or was removed." : "Couldn't load this post."));
    window.scrollTo?.(0, 0);
    return () => {
      cancelled = true;
    };
  }, [id]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard unavailable — ignore */
    }
  }

  const post = data?.post;
  const canManage = !!post && !!user && (user.role === "admin" || (user.role === "advocate" && user.id === post.author_id));

  async function handleDelete() {
    setDeleting(true);
    try {
      await blogApi.remove(post.id);
      navigate("/blog", { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't delete this post.");
      setDeleting(false);
      setConfirming(false);
    }
  }

  return (
    <div>
      <Navbar />
      <main className="mx-auto max-w-4xl px-6 py-10 sm:px-8">
        <Link to="/blog" className="inline-flex items-center gap-2 text-sm font-medium text-muted hover:text-text">
          <ArrowLeft className="h-4 w-4" /> All insights
        </Link>

        {error ? (
          <p className="mt-10 rounded-xl border border-border bg-surface p-8 text-center text-muted">{error}</p>
        ) : !post ? (
          <p className="mt-10 text-sm text-muted">Loading…</p>
        ) : (
          <article className="mt-6">
            <span className="rounded-full bg-ink px-3.5 py-1 text-xs font-semibold text-paper">{post.category}</span>
            <h1 className="mt-4 font-display text-3xl font-semibold leading-tight text-text sm:text-4xl">{postTitle(post)}</h1>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-y border-border py-4">
              <Byline post={post} />
              <div className="flex flex-wrap items-center gap-2">
                {canManage && (
                  <>
                    <Link to={`${user.role === "admin" ? "/admin/blog" : "/advocate/blog"}?edit=${post.id}`}>
                      <Button variant="outline" size="sm" className="gap-2">
                        <Pencil className="h-4 w-4" /> Edit
                      </Button>
                    </Link>
                    {confirming ? (
                      <>
                        <Button size="sm" variant="danger" disabled={deleting} onClick={handleDelete}>
                          {deleting ? "Deleting…" : "Confirm delete"}
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>
                          Cancel
                        </Button>
                      </>
                    ) : (
                      <Button variant="outline" size="sm" className="gap-2" onClick={() => setConfirming(true)}>
                        <Trash2 className="h-4 w-4" /> Delete
                      </Button>
                    )}
                  </>
                )}
                <Button variant="outline" size="sm" className="gap-2" onClick={copyLink}>
                  {copied ? <Check className="h-4 w-4" /> : <Link2 className="h-4 w-4" />}
                  {copied ? "Link copied" : "Copy link"}
                </Button>
              </div>
            </div>

            <div className="mt-6 overflow-hidden rounded-2xl bg-ink shadow-md">
              {post.media_type === "video" ? (
                <video
                  src={resolveUploadUrl(post.media_url)}
                  controls
                  playsInline
                  preload="metadata"
                  className="max-h-[560px] w-full bg-ink"
                />
              ) : (
                <img src={resolveUploadUrl(post.media_url)} alt={postTitle(post)} className="max-h-[640px] w-full object-contain" />
              )}
            </div>

            <p className="mt-6 whitespace-pre-line text-lg leading-relaxed text-text">{post.caption}</p>

            {!isAdminPost(post) && (
              <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-surface-2/60 p-5">
                <div>
                  <p className="font-semibold text-text">Need advice on {post.category.toLowerCase()}?</p>
                  <p className="mt-0.5 text-sm text-muted">Speak with Adv. {post.author_name} before you commit.</p>
                </div>
                <Link to={`/advocates/${post.author_id}`}>
                  <Button>View profile</Button>
                </Link>
              </div>
            )}

            {data.related.length > 0 && (
              <section className="mt-14">
                <h2 className="mb-5 text-sm font-semibold uppercase tracking-wider text-muted">More insights</h2>
                <div className="grid gap-6 sm:grid-cols-3">
                  {data.related.map((p) => (
                    <BlogCard key={p.id} post={p} />
                  ))}
                </div>
              </section>
            )}
          </article>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
