import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "outline"
  | "ghost"
  | "success"
  | "danger"
  | "dangerOutline";
export type ButtonSize = "lg" | "md" | "sm" | "xs";

const variants: Record<ButtonVariant, string> = {
  primary: "bg-cone text-white hover:bg-cone-dark",
  secondary: "bg-ink text-white hover:bg-ink/90",
  outline: "border border-line bg-white text-ink hover:bg-paper",
  ghost: "text-ink hover:bg-ink/5",
  success: "bg-status-resolved text-white hover:bg-status-resolved/90",
  danger: "bg-status-rejected text-white hover:bg-status-rejected/90",
  dangerOutline: "border border-status-rejected/30 bg-white text-status-rejected hover:bg-status-rejected/5",
};

const sizes: Record<ButtonSize, string> = {
  lg: "h-[52px] gap-2 rounded-xl px-6 text-base",
  md: "h-[42px] gap-2 rounded-lg px-5 text-sm",
  sm: "h-[34px] gap-1.5 rounded-lg px-3.5 text-[13px]",
  xs: "h-7 gap-1 rounded-lg px-2.5 text-xs",
};

interface StyleOptions {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  className?: string;
}

/** Use with next/link: <Link className={buttonStyles({ variant: "primary" })} /> */
export function buttonStyles({ variant = "primary", size = "md", fullWidth, className }: StyleOptions = {}) {
  return cn(
    "inline-flex shrink-0 items-center justify-center whitespace-nowrap font-semibold transition-colors",
    "disabled:cursor-not-allowed disabled:opacity-50",
    variants[variant],
    sizes[size],
    fullWidth && "w-full",
    className,
  );
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, StyleOptions {
  loading?: boolean;
  leftIcon?: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant, size, fullWidth, className, loading, leftIcon, disabled, children, type = "button", ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonStyles({ variant, size, fullWidth, className })}
      {...props}
    >
      {loading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : leftIcon}
      {children}
    </button>
  );
});
