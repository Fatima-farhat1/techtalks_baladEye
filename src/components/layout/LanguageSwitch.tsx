"use client";

import { useLanguage, type Lang } from "@/lib/i18n/LanguageProvider";
import { cn } from "@/lib/utils";

/** EN | عربي switch. Saves the choice and flips the page to right-to-left for Arabic. */
export function LanguageSwitch({ className }: { className?: string }) {
  const { t } = useLanguage();
  const { lang, setLang } = useLanguage();
  const option = (value: Lang, label: string) => (
    <button
      type="button"
      lang={value}
      aria-pressed={lang === value}
      onClick={() => setLang(value)}
      className={cn("rounded px-0.5 font-semibold", value === "ar" && "font-arabic", lang === value ? "text-ink" : "text-muted hover:text-ink")}
    >
      {label}
    </button>
  );
  return (
    <div role="group" aria-label={t("Language")} className={cn("flex items-center gap-1.5 text-sm", className)}>
      {option("en", "EN")}
      <span aria-hidden className="text-muted">|</span>
      {option("ar", "عربي")}
    </div>
  );
}
