import wide from "@/assets/brand/logo-wide.png";
import stacked from "@/assets/brand/logo-stacked.png";
import { cn } from "@/lib/utils";

// The Law Chamber logo. One artwork, so it's always used as-is (never recoloured).
//   variant "wide"    → icon + wordmark side by side (top bar, menu, footer)
//   variant "stacked" → icon above the wordmark (large, centred spots)
// The artwork is teal on transparent, so on a dark surface pass `onDark` and it sits on a white plate.
const HEIGHT = {
  wide: { sm: "h-7", md: "h-9", lg: "h-12", xl: "h-16" },
  stacked: { sm: "h-16", md: "h-24", lg: "h-32", xl: "h-44" },
};

export function Logo({ variant = "wide", size = "md", onDark = false, className }) {
  const image = (
    <img
      src={variant === "stacked" ? stacked : wide}
      alt="Law Chamber"
      draggable={false}
      className={cn("w-auto select-none", HEIGHT[variant][size], !onDark && className)}
    />
  );
  if (!onDark) return image;
  return <div className={cn("inline-flex rounded-xl bg-white px-3 py-2 shadow-sm", className)}>{image}</div>;
}
