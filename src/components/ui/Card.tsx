import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  padding?: "none" | "md" | "lg";
}

const paddings = { none: "", md: "p-4", lg: "p-6" };

export function Card({ padding = "lg", className, ...props }: CardProps) {
  return <div className={cn("rounded-xl border border-line bg-white", paddings[padding], className)} {...props} />;
}

export function CardTitle({ className, ...props }: HTMLAttributes<HTMLHeadingElement>) {
  return <h3 className={cn("text-h3 text-ink", className)} {...props} />;
}
