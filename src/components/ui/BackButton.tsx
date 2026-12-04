"use client";

import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { cn } from "@/lib/utils";

/** Goes back in history; if the page was opened directly, goes to `fallback`. */
export function BackButton({ fallback = "/", label = "Back", className }: { fallback?: string; label?: string; className?: string }) {
  const router = useRouter();
  const { t, lang } = useLanguage();
  return (
    <button
      type="button"
      onClick={() => (window.history.length > 1 ? router.back() : router.push(fallback))}
      className={cn("inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-semibold text-ink hover:bg-ink/5", className)}
    >
      <ArrowLeft className={cn("size-4", lang === "ar" && "rotate-180")} aria-hidden /> {t(label)}
    </button>
  );
}
