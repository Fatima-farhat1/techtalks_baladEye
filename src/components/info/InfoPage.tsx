"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BackButton } from "@/components/ui/BackButton";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { LocalDate, Trans } from "@/lib/i18n/T";

const PAGES = [
  { label: "About", href: "/about" },
  { label: "How it works", href: "/how-it-works" },
  { label: "FAQ", href: "/faq" },
  { label: "Community guidelines", href: "/guidelines" },
  { label: "Privacy Policy", href: "/privacy" },
  { label: "Contact", href: "/contact" },
  { label: "Report misuse", href: "/report-misuse" },
];

export function InfoSection({ title, children }: { title: string; children: ReactNode }) {
  const { t } = useLanguage();
  return (
    <section className="mt-10">
      <h2 className="text-h2 text-ink">{t(title)}</h2>
      <div className="mt-3 space-y-3 text-body font-normal text-muted [&_li]:ml-5 [&_ol]:list-decimal [&_ul]:list-disc [&_strong]:font-semibold [&_strong]:text-ink [&_a]:font-semibold [&_a]:text-link [&_a:hover]:underline">{children}</div>
    </section>
  );
}

export function InfoPage({ title, intro, updated, children }: { title: string; intro?: string; /** ISO date, e.g. "2026-11-24". */ updated?: string; children: ReactNode }) {
  const { t } = useLanguage();
  const pathname = usePathname();
  return (
    <div className="container-page py-10 lg:py-14">
      <BackButton fallback="/" className="-ml-2 mb-4" />
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[220px_1fr] lg:gap-12">
        <nav aria-label={t("About BaladEye")} className="lg:sticky lg:top-28 lg:self-start">
          <ul className="flex flex-wrap gap-2 lg:flex-col lg:gap-1">
            {PAGES.map((p) => (
              <li key={p.href}>
                <Link
                  href={p.href} aria-current={pathname === p.href ? "page" : undefined}
                  className={cn("block rounded-lg px-3 py-2 text-sm font-semibold", pathname === p.href ? "bg-ink text-white" : "bg-white text-ink hover:bg-line/60 lg:bg-transparent")}
                >
                  {t(p.label)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <article className="max-w-3xl">
          <h1 className="text-h1 sm:text-[2.25rem]">{t(title)}</h1>
          {intro && <p className="mt-3 text-[1.0625rem] font-normal leading-relaxed text-muted">{t(intro)}</p>}
          {updated && <p className="mt-2 text-small font-normal text-muted"><Trans text="Last updated {date}" parts={{ date: <LocalDate iso={updated} kind="day" /> }} /></p>}
          {children}
        </article>
      </div>
    </div>
  );
}
