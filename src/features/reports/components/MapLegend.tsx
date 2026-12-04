"use client";

import { STATUS_META } from "../constants";
import { PUBLIC_REPORT_STATUSES } from "../types";
import { useLanguage } from "@/lib/i18n/LanguageProvider";

/** Status legend chip, bottom-left of the map (design: Approved / In Progress / Resolved). */
export function MapLegend() {
  const { t } = useLanguage();
  return (
    <ul
      aria-label={t("Map legend")}
      className="pointer-events-none absolute bottom-6 left-3 flex items-center gap-4 rounded-[var(--r-sm)] bg-[color:var(--surface)] px-3.5 py-2 text-[13px] font-medium [box-shadow:var(--shadow)]"
    >
      {PUBLIC_REPORT_STATUSES.map((s) => (
        <li key={s} className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="size-2 rounded-full"
            style={{ backgroundColor: STATUS_META[s].color }}
          />
          {t(STATUS_META[s].label)}
        </li>
      ))}
    </ul>
  );
}
