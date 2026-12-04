"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { MAX_PHOTO_SIZE_MB, STATUS_META } from "@/lib/constants";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { T, Trans } from "@/lib/i18n/T";

interface Faq { q: string; a: ReactNode }

const STATUS_HELP: [keyof typeof STATUS_META, string][] = [
  ["pending", "You submitted the report. Only you can see it."],
  ["under_review", "A moderator is checking for duplicates, spam and a clear photo."],
  ["approved", "The report is public on the map."],
  ["in_progress", "Repair work has started."],
  ["waiting_confirmation", "The municipality sent after-repair photos. A BaladEye admin is checking that it is fixed."],
  ["resolved", "An admin confirmed the repair."],
  ["rejected", "A moderator rejected the report and gave a reason."],
];

const FAQS: { group: string; items: Faq[] }[] = [
  { group: "About BaladEye", items: [
    { q: "What is BaladEye?", a: "BaladEye is a community platform for documenting public infrastructure problems across Lebanon: potholes, damaged roads, broken streetlights, overflowing garbage, water leaks and other issues. Residents report with a photo and a pin, moderators review each report, and approved reports appear on the public map." },
    { q: "Is BaladEye an official municipal or government service?", a: <Trans text="No. BaladEye is an independent civic project, not affiliated with any municipality or ministry. A moderator's approval confirms that a report is credible. It does not guarantee a repair. For emergencies call {a} or {b} (Civil Defense)." parts={{ a: <strong>112</strong>, b: <strong>175</strong> }} /> },
  ]},
  { group: "Reporting", items: [
    { q: "How do I report an issue?", a: <Trans text="Log in or {signup}, then choose {report}. Pick a category, add a photo, describe the problem and place the pin on the map. Submit, and you can follow its progress from your dashboard." parts={{ signup: <Link href="/signup"><T>{"create a free account"}</T></Link>, report: <strong><T>{"Report an Issue"}</T></strong> }} /> },
    { q: "What kind of photo should I upload?", a: <Trans text="A clear JPG or PNG up to {size} MB, taken in daylight from a few steps back. Include something for scale, like a car, curb or shoe. Please don't include faces or licence plates." parts={{ size: MAX_PHOTO_SIZE_MB }} /> },
    { q: "Can I report more than one problem at once?", a: "Please send one issue per report. It helps moderators check it and helps the right crew find it." },
  ]},
  { group: "Review and status", items: [
    { q: "How long does the review take?", a: "Usually within 48 hours. You get an update when the status changes." },
    { q: "What do the statuses mean?", a: <ul>{STATUS_HELP.map(([s, text]) => <li key={s}><strong><T>{STATUS_META[s].label}</T>:</strong> <T>{text}</T></li>)}</ul> },
    { q: "Why was my report rejected?", a: "Common reasons are a duplicate of an existing report, an unclear photo, a wrong location, or something that is not an infrastructure issue. The reason is shown on your report and in your dashboard. You can submit a new report at any time." },
    { q: "Who fixes the problem?", a: "Approved reports can be assigned to a municipality by a BaladEye admin. The municipality updates progress and sends after-repair photos. A BaladEye admin then confirms the repair before the report is marked Resolved. BaladEye cannot guarantee that a municipality will act." },
  ]},
  { group: "Privacy and safety", items: [
    { q: "Who can see my name and email?", a: "Your name and email are never shown on public reports. Public reports show the photo, category, description, location and status." },
    { q: "How do I report a misleading or inappropriate report?", a: <Trans text="Use the {misuse} page. Please read the {guidelines} to see what we expect." parts={{ misuse: <Link href="/report-misuse"><T>{"Report misuse"}</T></Link>, guidelines: <Link href="/guidelines"><T>{"Community guidelines"}</T></Link> }} /> },
    { q: "How can I contact the team?", a: <Trans text="Use the {contact} page for questions, bugs and feedback." parts={{ contact: <Link href="/contact"><T>{"Contact"}</T></Link> }} /> },
  ]},
];

export function FaqList() {
  const { t } = useLanguage();
  return (
    <div className="mt-8 space-y-10">
      {FAQS.map((g) => (
        <section key={g.group}>
          <h2 className="text-h3">{t(g.group)}</h2>
          <div className="mt-3 divide-y divide-line rounded-xl border border-line bg-white">
            {g.items.map((item) => (
              <details key={item.q} className="group px-5 py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-ink [&::-webkit-details-marker]:hidden">
                  {t(item.q)}
                  <ChevronDown className="size-4 shrink-0 text-muted transition-transform group-open:rotate-180" aria-hidden />
                </summary>
                <div className="mt-3 space-y-2 text-body font-normal text-muted [&_a]:font-semibold [&_a]:text-link [&_a:hover]:underline [&_li]:ml-5 [&_li]:list-disc [&_li]:py-0.5 [&_strong]:font-semibold [&_strong]:text-ink">{typeof item.a === "string" ? t(item.a) : item.a}</div>
              </details>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
