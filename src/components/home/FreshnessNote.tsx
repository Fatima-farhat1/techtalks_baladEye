import { Info } from "lucide-react";
import { T } from "@/lib/i18n/T";

/** Public pages are cached for 30 seconds (PUBLIC_CACHE_SECONDS in reports.service.ts). */
export function FreshnessNote({ className = "" }: { className?: string }) {
  return (
    <p className={`flex items-center gap-1.5 text-small font-normal text-muted ${className}`} data-testid="freshness-note">
      <Info className="size-3.5 shrink-0" aria-hidden />
      <T>{"New and updated reports can take up to 30 seconds to appear here."}</T>
    </p>
  );
}
