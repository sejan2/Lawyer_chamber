import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { blogApi, resolveUploadUrl } from "@/lib/api";
import { BlogMedia, Byline } from "@/components/blog/BlogCard";
import { formatLongDate, postTitle } from "@/lib/blogFormat";
import { Reveal } from "@/components/ui/reveal";
import { cn } from "@/lib/utils";

// One post, laid out like a magazine "latest" slot: the picture or video first, then the date,
// headline, a short excerpt and the author. No box around it.
function InsightCard({ post, wide = false }) {
  return (
    <Link
      to={`/blog/${post.id}`}
      data-insight
      className={cn("group block", wide && "md:grid md:grid-cols-2 md:items-center md:gap-10")}
    >
      <BlogMedia post={post} className="aspect-[16/10] shadow-md" />
      <div className={cn("mt-6", wide && "md:mt-0")}>
        <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-2">
          {post.category} <span className="mx-1.5">·</span> {formatLongDate(post.created_at)}
        </p>
        <h3 className="mt-3 font-display text-2xl leading-snug text-text transition-colors group-hover:text-ink sm:text-[1.7rem]">
          {postTitle(post)}
        </h3>
        <p className="mt-3 line-clamp-3 leading-relaxed text-muted">{post.caption}</p>
        <div className="mt-5 flex items-center justify-between gap-4">
          <Byline post={post} />
          <span className="flex items-center gap-1.5 text-sm font-semibold text-ink">
            Read
            <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
          </span>
        </div>
      </div>
    </Link>
  );
}

// Home page "Latest Insights": the two newest posts side by side, each taking half the width.
// Pick a practice area to see the latest two in that area. Renders nothing until a post exists.
export function BlogSection() {
  const [categories, setCategories] = useState(null); // null = not loaded yet
  const [active, setActive] = useState("All");
  const [posts, setPosts] = useState([]);
  const [fetching, setFetching] = useState(true);

  useEffect(() => {
    blogApi
      .categories()
      .then((res) => setCategories(res.data.categories || []))
      .catch(() => setCategories([]));
  }, []);

  useEffect(() => {
    setFetching(true);
    blogApi
      .list({ limit: 2, ...(active === "All" ? {} : { category: active }) })
      .then((res) => setPosts(res.data.posts || []))
      .catch(() => setPosts([]))
      .finally(() => setFetching(false));
  }, [active]);

  const total = (categories || []).reduce((n, c) => n + c.count, 0);
  if (categories !== null && total === 0) return null; // nothing published yet

  return (
    <section id="resources" className="scroll-mt-16 border-t border-border bg-surface">
      <div className="mx-auto max-w-7xl px-6 py-16 sm:px-10">
        <Reveal className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-3xl text-text">Latest Insights</h2>
            <div className="mt-3 h-0.5 w-12 bg-ink" />
          </div>
          <Link to="/blog" className="group flex items-center gap-2 text-sm font-semibold text-ink">
            View all insights
            <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
          </Link>
        </Reveal>

        {categories && categories.length > 1 && (
          <Reveal delay={80} className="mt-7 flex flex-wrap gap-2">
            {[{ name: "All", count: total }, ...categories].map((c) => (
              <button
                key={c.name}
                type="button"
                onClick={() => setActive(c.name)}
                aria-pressed={active === c.name}
                className={cn(
                  "rounded-full px-4 py-1.5 text-sm font-medium transition-all",
                  active === c.name ? "bg-ink text-white" : "border border-border text-text/80 hover:border-tint-2 hover:bg-tint"
                )}
              >
                {c.name}
              </button>
            ))}
          </Reveal>
        )}

        <div
          className={cn(
            "mt-10 grid gap-10 transition-opacity duration-300",
            posts.length > 1 ? "md:grid-cols-2" : "",
            fetching ? "opacity-40" : "opacity-100"
          )}
        >
          {posts.map((p, i) => (
            <Reveal key={p.id} delay={i * 120}>
              <InsightCard post={p} wide={posts.length === 1} />
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
