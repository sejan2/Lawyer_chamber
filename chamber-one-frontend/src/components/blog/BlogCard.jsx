import { Link } from "react-router-dom";
import { ArrowUpRight, Play } from "lucide-react";
import { resolveUploadUrl } from "@/lib/api";
import { authorLabel, formatLongDate, isAdminPost, postTitle } from "@/lib/blogFormat";
import { Avatar } from "@/components/ui/kit";
import { cn } from "@/lib/utils";

// The photo or the first frame of the video, with the category and a play badge on top.
export function BlogMedia({ post, className, rounded = "rounded-2xl" }) {
  // blob: URLs come from the upload preview (a file not yet uploaded) and must be used as they are.
  const src = post.media_url.startsWith("blob:") ? post.media_url : resolveUploadUrl(post.media_url);
  const isVideo = post.media_type === "video";
  return (
    <div className={cn("relative overflow-hidden bg-ink", rounded, className)}>
      {isVideo ? (
        // "#t=0.1" makes the browser paint a frame from the start as the poster.
        <video
          src={`${src}#t=0.1`}
          preload="metadata"
          muted
          playsInline
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
      ) : (
        <img
          src={src}
          alt={postTitle(post)}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-ink/40 via-transparent to-transparent" />
      <span className="absolute left-3 top-3 rounded-full bg-paper/95 px-3 py-1 text-[11px] font-semibold text-ink shadow-sm">
        {post.category}
      </span>
      {isVideo && (
        <span className="absolute inset-0 flex items-center justify-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-paper/95 text-ink shadow-lg transition-transform group-hover:scale-110">
            <Play className="ml-0.5 h-6 w-6" fill="currentColor" strokeWidth={0} />
          </span>
        </span>
      )}
    </div>
  );
}

function Byline({ post, light = false }) {
  const photo = isAdminPost(post) ? null : resolveUploadUrl(post.author_photo);
  return (
    <div className="flex items-center gap-2.5">
      <Avatar name={post.author_name} src={photo} size="sm" />
      <div className="min-w-0">
        <p className={cn("truncate text-xs font-semibold", light ? "text-paper" : "text-text")}>{authorLabel(post)}</p>
        <p className={cn("text-[11px]", light ? "text-paper/60" : "text-muted-2")}>{formatLongDate(post.created_at)}</p>
      </div>
    </div>
  );
}

// One post card (used on the blog page and the upload preview).
// `preview` = same look but not a link (used for the live preview while uploading).
export function BlogCard({ post, preview = false }) {
  const Wrapper = preview ? "div" : Link;
  const wrapperProps = preview ? {} : { to: `/blog/${post.id}` };

  return (
    <Wrapper
      {...wrapperProps}
      data-blog-card
      className={cn(
        "group flex overflow-hidden rounded-2xl border border-border bg-surface shadow-sm transition-all",
        !preview && "hover:-translate-y-1 hover:shadow-lg",
        "flex-col"
      )}
    >
      <BlogMedia post={post} rounded="rounded-none" className="aspect-[16/10]" />

      <div className="flex flex-1 flex-col p-5">
        <h3 className="font-display text-lg leading-snug text-text">
          <span className="line-clamp-2">{postTitle(post)}</span>
        </h3>
        <p className="mt-2.5 line-clamp-3 text-sm leading-relaxed text-muted">
          {post.caption}
        </p>

        <div className="mt-auto flex items-center justify-between gap-3 pt-5">
          <Byline post={post} />
          {!preview && (
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-2 text-ink transition-colors group-hover:bg-ink group-hover:text-paper">
              <ArrowUpRight className="h-4 w-4" strokeWidth={2} />
            </span>
          )}
        </div>
      </div>
    </Wrapper>
  );
}

export { Byline };
