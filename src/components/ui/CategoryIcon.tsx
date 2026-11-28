import { CATEGORY_META } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { IssueCategory } from "@/types";

export function CategoryIcon({ category, size = "md", className }: { category: IssueCategory; size?: "sm" | "md" | "lg"; className?: string }) {
  const meta = CATEGORY_META[category];
  const Icon = meta.icon;
  const box = { sm: "size-6 rounded-md", md: "size-10 rounded-lg", lg: "size-14 rounded-xl" }[size];
  const icon = { sm: "size-3.5", md: "size-5", lg: "size-6" }[size];
  return (
    <span className={cn("inline-flex shrink-0 items-center justify-center", box, meta.tint, meta.color, className)}>
      <Icon className={icon} aria-hidden />
    </span>
  );
}
