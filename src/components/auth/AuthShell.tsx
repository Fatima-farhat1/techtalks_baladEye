"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, Star } from "lucide-react";
import { LanguageSwitch } from "@/components/layout/LanguageSwitch";
import { Logo } from "@/components/layout/Logo";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { T } from "@/lib/i18n/T";

// Testimonial content in the design is sample copy. Replace with real data when available.
const TESTIMONIAL = {
  report: "Pothole on Abou Samra main road",
  rating: 4.3,
  ratings: 12,
  quote: "I reported the leak on our street on Monday. By Friday a crew was there.",
  author: "Hadi S., Verdun, Beirut",
};

function BrandPanel() {
  const { t } = useLanguage();
  return (
    <aside className="relative hidden overflow-hidden bg-gradient-to-b from-[#26406A] to-ink text-white lg:flex lg:flex-col lg:justify-between lg:p-16">
      {/* Faint street-grid texture */}
      <svg className="pointer-events-none absolute inset-0 size-full opacity-[0.07]" aria-hidden>
        <defs>
          <pattern id="streets" width="140" height="140" patternUnits="userSpaceOnUse">
            <path d="M0 70H140M70 0V140" stroke="#fff" strokeWidth="10" />
            <path d="M0 0L140 140" stroke="#fff" strokeWidth="5" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#streets)" />
      </svg>

      <Logo onDark className="relative" />

      <div className="relative">
        <div className="flex max-w-md items-center gap-4 rounded-xl bg-white p-4 text-ink">
          <div className="h-[72px] w-[72px] shrink-0 rounded-lg bg-gradient-to-br from-line to-muted/60" aria-hidden />
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-status-resolved/10 px-2.5 py-1 text-xs font-semibold text-status-resolved-text">
              <span className="size-1.5 rounded-full bg-status-resolved" aria-hidden /> {t("Resolved")}
            </span>
            <p className="mt-1.5 text-sm font-bold">{t(TESTIMONIAL.report)}</p>
            <p className="mt-1 flex items-center gap-1 text-small font-normal text-muted">
              <span className="flex" aria-hidden>
                {[0, 1, 2, 3, 4].map((i) => (
                  <Star key={i} className={`size-3.5 ${i < Math.round(TESTIMONIAL.rating) ? "fill-status-progress text-status-progress" : "fill-line text-line"}`} />
                ))}
              </span>
              {TESTIMONIAL.rating} · {t("{n} ratings").replace("{n}", String(TESTIMONIAL.ratings))}
            </p>
          </div>
        </div>
        <blockquote className="mt-8 max-w-xl">
          <p className="text-[34px] font-bold leading-[1.2]">“{t(TESTIMONIAL.quote)}”</p>
          <footer className="mt-5 text-body font-normal text-white/70">— {t(TESTIMONIAL.author)}</footer>
        </blockquote>
      </div>
    </aside>
  );
}

/** Split layout shared by login and sign-up. Mobile shows only the form with a compact header. */
export function AuthShell({ children }: { children: ReactNode }) {
  const { t } = useLanguage();
  return (
    <div className="grid grid-cols-1 min-h-screen bg-white lg:grid-cols-[42fr_58fr]">
      <BrandPanel />
      <div className="flex flex-col">
        {/* Mobile header */}
        <header className="relative flex h-16 items-center justify-center border-b border-line lg:hidden">
          <Link href="/" aria-label={t("Back to home")} className="absolute start-4 flex size-10 items-center justify-center rounded-lg">
            <ArrowLeft className="size-5 rtl:rotate-180" aria-hidden />
          </Link>
          <Logo showSubtitle={false} />
          <LanguageSwitch className="absolute end-4" />
        </header>
        {/* Desktop header */}
        <div className="hidden items-center justify-between px-16 py-12 lg:flex">
          <Link href="/" className="flex items-center gap-2 text-sm font-normal text-muted hover:text-ink">
            <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden /> <T>{"Back to Home"}</T>
          </Link>
          <LanguageSwitch />
        </div>
        <main className="flex flex-1 items-start justify-center px-5 py-8 lg:items-center lg:px-16 lg:pb-24 lg:pt-0">
          <div className="w-full max-w-[430px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
