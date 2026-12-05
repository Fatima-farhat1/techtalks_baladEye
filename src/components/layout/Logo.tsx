"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/lib/i18n/LanguageProvider";

export function LogoMark({ className, onDark }: { className?: string; onDark?: boolean }) {
  return (
    <span className={cn("inline-flex size-10 items-center justify-center rounded-[10px]", onDark ? "bg-white" : "bg-ink", className)}>
      <svg viewBox="0 0 24 24" className="size-6" aria-hidden>
        <path d="M12 2.5c-3.6 0-6.5 2.8-6.5 6.4 0 4.6 5.2 10.4 6 11.2.3.3.7.3 1 0 .8-.8 6-6.6 6-11.2 0-3.6-2.9-6.4-6.5-6.4Z" fill="#E0582A" />
        <circle cx="12" cy="9" r="2.6" fill="#fff" />
        <circle cx="12" cy="9" r="1.1" fill="#12233F" />
      </svg>
    </span>
  );
}

interface LogoProps {
  href?: string;
  onDark?: boolean;
  showSubtitle?: boolean;
  className?: string;
}

export function Logo({ href = "/", onDark, showSubtitle = true, className }: LogoProps) {
  const { t } = useLanguage();
  return (
    <Link href={href} className={cn("inline-flex items-center gap-2.5", className)} aria-label={t("BaladEye home")}>
      <LogoMark onDark={onDark} />
      <span className="flex flex-col leading-none">
        <span className={cn("text-xl font-bold", onDark ? "text-white" : "text-ink")}>
          {/* i18n-ignore: the brand name stays as it is */}
          Balad<span className="text-cone">Eye</span>
        </span>
        {showSubtitle && (
          <span className={cn("mt-1 text-[11px] font-medium", onDark ? "text-white/60" : "text-muted")}>
            <span lang="ar" className="font-arabic">عين البلد</span> · {t("Lebanon")}
          </span>
        )}
      </span>
    </Link>
  );
}
