import { useEffect, useState } from "react";
import { Newspaper } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { SiteFooter } from "@/components/SiteFooter";
import { BlogCard } from "@/components/blog/BlogCard";
import { blogApi } from "@/lib/api";
import { EmptyState, FilterTabs } from "@/components/ui/kit";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 9;

// /blog — every published post, filterable by practice area and by photo / video.
export function BlogList() {
  const [categories, setCategories] = useState([]);
  const [category, setCategory] = useState("All");
  const [type, setType] = useState("all");
  const [posts, setPosts] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    blogApi.categories().then((res) => setCategories(res.data.categories || [])).catch(() => {});
  }, []);

  // New filter → start again from page 1.
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    blogApi
      .list({ limit: PAGE_SIZE, page: 1, ...(category === "All" ? {} : { category }), ...(type === "all" ? {} : { type }) })
      .then((res) => {
        if (cancelled) return;
        setPosts(res.data.posts || []);
        setHasMore(!!res.data.has_more);
        setTotal(res.data.total || 0);
        setPage(1);
      })
      .catch((err) => !cancelled && setError(err.response?.data?.message || "Couldn't load posts."))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [category, type]);

  async function loadMore() {
    setLoadingMore(true);
    try {
      const res = await blogApi.list({
        limit: PAGE_SIZE,
        page: page + 1,
        ...(category === "All" ? {} : { category }),
        ...(type === "all" ? {} : { type }),
      });
      setPosts((current) => [...current, ...(res.data.posts || [])]);
      setHasMore(!!res.data.has_more);
      setPage(page + 1);
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't load more.");
    } finally {
      setLoadingMore(false);
    }
  }

  const allCount = categories.reduce((n, c) => n + c.count, 0);

  return (
    <div>
      <Navbar />

      <header className="bg-ink text-paper">
        <div className="mx-auto max-w-7xl px-6 py-14 sm:px-10">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-paper/55">Legal Insights</p>
          <h1 className="mt-2 font-display text-4xl">Guidance from our advocates</h1>
          <p className="mt-3 max-w-2xl text-paper/70">
            Photos and videos on the law that affects you, organised by practice area.
          </p>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-6 py-10 sm:px-10">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap gap-2">
            {[{ name: "All", count: allCount }, ...categories].map((c) => (
              <button
                key={c.name}
                type="button"
                aria-pressed={category === c.name}
                onClick={() => setCategory(c.name)}
                className={cn(
                  "flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-medium transition-colors",
                  category === c.name ? "bg-ink text-paper" : "border border-border bg-surface text-text hover:bg-surface-2"
                )}
              >
                {c.name}
                <span className={cn("text-xs", category === c.name ? "text-paper/60" : "text-muted-2")}>{c.count}</span>
              </button>
            ))}
          </div>
          <FilterTabs
            label="Media type"
            value={type}
            onChange={setType}
            tabs={[
              { key: "all", label: "All" },
              { key: "image", label: "Photos" },
              { key: "video", label: "Videos" },
            ]}
          />
        </div>

        {error && (
          <p className="mt-6 rounded-lg border border-admin/30 bg-admin/10 px-3 py-2 text-sm text-admin">{error}</p>
        )}

        {loading ? (
          <p className="mt-10 text-sm text-muted">Loading…</p>
        ) : posts.length === 0 ? (
          <div className="mt-8">
            <EmptyState icon={Newspaper} title="No posts here yet">
              Try another practice area or media type.
            </EmptyState>
          </div>
        ) : (
          <>
            <p className="mt-6 text-sm text-muted">
              {total} post{total === 1 ? "" : "s"}
            </p>
            <div className="mt-4 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {posts.map((p) => (
                <BlogCard key={p.id} post={p} />
              ))}
            </div>
            {hasMore && (
              <div className="mt-10 text-center">
                <Button variant="outline" size="lg" disabled={loadingMore} onClick={loadMore}>
                  {loadingMore ? "Loading…" : "Load more"}
                </Button>
              </div>
            )}
          </>
        )}
      </div>

      <SiteFooter />
    </div>
  );
}
