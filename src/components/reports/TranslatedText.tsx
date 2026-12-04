"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "@/lib/i18n/LanguageProvider";

type Field = "title" | "description";
interface ReportTranslation { title: string; description: string }

// One request per report, shared by its title and description.
const requests = new Map<string, Promise<ReportTranslation | null>>();
function load(reportId: string) {
  let request = requests.get(reportId);
  if (!request) {
    request = fetch(`/api/reports/${encodeURIComponent(reportId)}/translation`, { credentials: "include" })
      .then((res) => (res.ok ? (res.json() as Promise<ReportTranslation>) : null))
      .catch(() => null);
    requests.set(reportId, request);
  }
  return request;
}

/**
 * What a resident wrote, shown in Arabic when Arabic is selected (machine translation,
 * cached in MongoDB). Renders the original text until the translation arrives.
 */
export function TranslatedText({ reportId, field, children }: { reportId: string; field: Field; children: string }) {
  const { lang } = useLanguage();
  const [arabic, setArabic] = useState<string | null>(null);

  useEffect(() => {
    if (lang !== "ar") return;
    let active = true;
    load(reportId).then((t) => active && t && setArabic(t[field]));
    return () => { active = false; };
  }, [lang, reportId, field]);

  return <>{lang === "ar" && arabic ? arabic : children}</>;
}
