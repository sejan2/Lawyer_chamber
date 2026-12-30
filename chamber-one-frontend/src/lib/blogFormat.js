// Shared helpers for the blog ("Legal Insights") screens.

export const IMAGE_EXT = [".jpg", ".jpeg", ".png", ".webp"];
export const VIDEO_EXT = [".mp4", ".webm", ".mov"];
export const BLOG_ACCEPT = [...IMAGE_EXT, ...VIDEO_EXT].join(",");
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024;
export const MAX_CAPTION = 1000;
export const MAX_TITLE = 160;

const extOf = (name = "") => name.slice(name.lastIndexOf(".")).toLowerCase();

// "image" | "video" | null (not allowed)
export function fileKind(file) {
  const ext = extOf(file?.name);
  if (IMAGE_EXT.includes(ext)) return "image";
  if (VIDEO_EXT.includes(ext)) return "video";
  return null;
}

// Returns an error message, or "" if the file is fine.
export function validateMedia(file) {
  const kind = fileKind(file);
  if (!kind) return "Use a jpg, png or webp image, or an mp4, webm or mov video.";
  if (kind === "image" && file.size > MAX_IMAGE_BYTES) return "Images can be up to 10 MB.";
  if (kind === "video" && file.size > MAX_VIDEO_BYTES) return "Videos can be up to 50 MB.";
  return "";
}

export const isAdminPost = (post) => post.author_role === "admin";
export const authorLabel = (post) => (isAdminPost(post) ? "Law Chamber Team" : `Adv. ${post.author_name}`);

// The headline, or the start of the caption when no title was given.
export function postTitle(post) {
  if (post.title) return post.title;
  const first = (post.caption || "").split(/(?<=[.!?])\s/)[0] || post.caption || "";
  return first.length > 80 ? `${first.slice(0, 77).trim()}…` : first;
}

export function formatLongDate(value) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });
}
