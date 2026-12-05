"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "@/lib/i18n/LanguageProvider";

type Field = "title" | "description" | "address" | "location" | "rejection";
type ReportTranslation = Record<Field, string> & { translated?: boolean };

/** Server limit per request (POST /api/reports/translations). */
const BATCH = 50;

// One promise per report, shared by its title and description and by every list that shows it.
const requests = new Map<string, Promise<ReportTranslation | null>>();
// Reports asked for during the current render, sent together a moment later.
let queued = new Map<string, (t: ReportTranslation | null) => void>();
let timer: ReturnType<typeof setTimeout> | null = null;

async function flush() {
  timer = null;
  const batch = queued;
  queued = new Map();
  const ids = [...batch.keys()];
  for (let i = 0; i < ids.length; i += BATCH) {
    const chunk = ids.slice(i, i + BATCH);
    let result: Record<string, ReportTranslation> = {};
    try {
      const res = await fetch("/api/reports/translations", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: chunk }),
      });
      if (res.ok) result = (await res.json()) as Record<string, ReportTranslation>;
    } catch { /* stays in the original language */ }
    for (const id of chunk) {
      // A miss (DeepL off or failing) is asked again on the next page instead of being kept.
      if (!result[id]?.translated) requests.delete(id);
      batch.get(id)!(result[id] ?? null);
    }
  }
}

function load(reportId: string) {
  let request = requests.get(reportId);
  if (!request) {
    request = new Promise((resolve) => queued.set(reportId, resolve));
    requests.set(reportId, request);
    timer ??= setTimeout(flush, 30);
  }
  return request;
}

/**
 * What a resident wrote (title, description, address; "location" is the address without the
 * city, as lists show it; "rejection" is the moderator's rejection message), shown in Arabic when Arabic is selected (machine translation,
 * cached in MongoDB). Renders the original text until the translation arrives. A list of
 * reports makes one request for all of them.
 */
export function TranslatedText({ reportId, field, children, sample = false }: { reportId: string; field: Field; children: string; sample?: boolean }) {
  const { lang, t } = useLanguage();
  const [arabic, setArabic] = useState<string | null>(null);

  useEffect(() => {
    if (lang !== "ar" || sample) return;
    let active = true;
    load(reportId).then((t) => active && t && setArabic(t[field]));
    return () => { active = false; };
  }, [lang, reportId, field, sample]);

  return <>{sample ? t(children) : lang === "ar" && arabic ? arabic : children}</>;
}
