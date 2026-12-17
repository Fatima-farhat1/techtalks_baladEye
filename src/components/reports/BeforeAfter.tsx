"use client";

import { useState } from "react";
import { sized } from "@/lib/photo";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { T } from "@/lib/i18n/T";

/**
 * The original report photo next to the photo the fixers uploaded after the repair, so a
 * resident can judge the work before rating it. Both come from the report's own photo routes,
 * which decide who may see them: a photo that can't be loaded simply isn't shown.
 */
export function BeforeAfter({ reportId }: { reportId: string }) {
  const { t } = useLanguage();
  const [missing, setMissing] = useState<{ before?: boolean; after?: boolean }>({});
  if (missing.before && missing.after) return null;
  const photos = [
    { key: "before" as const, src: `/api/reports/${reportId}/photo`, alt: t("Before the repair"), label: "BEFORE", badge: "bg-black/65" },
    { key: "after" as const, src: `/api/reports/${reportId}/evidence-photo`, alt: t("After the repair"), label: "AFTER", badge: "bg-emerald-600" },
  ];
  return (
    <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2" data-testid="before-after">
      {photos.filter((p) => !missing[p.key]).map((p) => (
        <figure key={p.key} className="relative m-0 aspect-[4/3] overflow-hidden rounded-lg bg-line">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={sized(p.src, 960)} alt={p.alt} loading="lazy" decoding="async" className="size-full object-cover"
            onError={() => setMissing((m) => ({ ...m, [p.key]: true }))}
          />
          <figcaption className={`absolute left-2 top-2 rounded px-2 py-1 text-xs font-bold tracking-wide text-white ${p.badge}`}><T>{p.label}</T></figcaption>
        </figure>
      ))}
    </div>
  );
}
