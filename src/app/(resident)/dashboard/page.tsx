"use client";

import Link from "next/link";
import { Camera, FileText } from "lucide-react";
import { useCurrentUser } from "@/components/layout/RoleLayout";
import { MyReportsPanel } from "@/components/reports/MyReportsPanel";
import { buttonStyles, Card } from "@/components/ui";
import { getMyReports } from "@/lib/api/reports";
import { STATUS_META } from "@/lib/constants";
import { } from "@/lib/format";
import { useAsync } from "@/lib/hooks/useAsync";
import { cn } from "@/lib/utils";
import type { ReportStatus } from "@/types";
import { T, LocalDate, UserName } from "@/lib/i18n/T";
import { TranslatedText } from "@/components/reports/TranslatedText";
import { useLanguage } from "@/lib/i18n/LanguageProvider";

const STATUSES = Object.keys(STATUS_META) as ReportStatus[];
const ACTIVITY_TITLE: Record<ReportStatus, string> = {
  pending: "You submitted a report", under_review: "Moderator review started", approved: "Report approved",
  in_progress: "Repair in progress", waiting_confirmation: "Repair evidence sent, waiting for confirmation",
  resolved: "Completion approved", rejected: "Report rejected",
};

function greeting() {
  const hour = new Date().getHours();
  return hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
}

export default function DashboardPage() {
  const user = useCurrentUser();
  const { t } = useLanguage();
  const { data: reports, loading, error, reload } = useAsync(getMyReports);

  const count = (s: ReportStatus) => reports?.filter((r) => r.status === s).length ?? 0;
  const total = reports?.length ?? 0;
  const n = (text: string, value: number) => t(text).replace("{n}", String(value));
  const working = count("in_progress");
  const waiting = count("pending") + count("under_review");
  const summary = [
    n(total === 1 ? "You've submitted {n} report." : "You've submitted {n} reports.", total),
    working ? n(working === 1 ? "{n} is being worked on" : "{n} are being worked on", working) : "",
    waiting ? n("{n} waiting for review", waiting) : "",
  ].filter(Boolean);
  // "You've submitted 3 reports." then the optional parts joined with "and", always ending with a period.
  const [first, ...rest] = summary;
  const summaryText = rest.length ? `${first} ${rest.join(` ${t("and")} `)}.` : first;

  const activity = (reports ?? [])
    .flatMap((r) => r.history.map((h) => ({ ...h, code: r.code, title: r.title })))
    .sort((a, b) => +new Date(b.date) - +new Date(a.date))
    .slice(0, 5);

  return (
    <div className="container-page py-8">
      <p className="text-sm font-normal text-muted">
        <LocalDate iso={new Date()} kind="long" />
      </p>
      <div className="mt-1 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-h1"><T>{greeting()}</T>, <UserName user={user} /></h1>
          {!loading && !error && <p className="mt-1 text-body font-normal text-muted">{summaryText}</p>}
        </div>
        <Link href="/report/new" className={buttonStyles({ variant: "primary", size: "lg", className: "w-full sm:w-auto" })}>
          <Camera className="size-5" aria-hidden /> <T>{"Report an Issue"}</T>
        </Link>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-8">
        <div className="flex flex-col rounded-xl border border-ink bg-ink p-4 text-white">
          <p className="flex min-h-11 items-center justify-center gap-2 text-center text-small"><FileText className="size-4" aria-hidden /> <T>{"My Reports"}</T></p>
          <p className="mt-auto whitespace-nowrap pt-2 text-center text-3xl font-bold tabular-nums">{loading ? "–" : total}</p>
        </div>
        {STATUSES.map((s) => (
          <Card key={s} padding="md" className="flex flex-col">
            <p className="flex min-h-11 items-center justify-center gap-2 text-center text-small text-muted"><span className={cn("size-2 shrink-0 rounded-full", STATUS_META[s].dot)} aria-hidden /> <T>{STATUS_META[s].label}</T></p>
            <p className="mt-auto whitespace-nowrap pt-2 text-center text-3xl font-bold tabular-nums">{loading ? "–" : count(s)}</p>
          </Card>
        ))}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <MyReportsPanel reports={reports} loading={loading} error={error} onRetry={reload} />
        <Card className="h-fit">
          <h2 className="text-h3"><T>{"Recent activity"}</T></h2>
          {activity.length === 0 ? (
            <p className="mt-3 text-sm font-normal text-muted"><T>{"Updates on your reports will appear here."}</T></p>
          ) : (
            <ul className="mt-4 space-y-4">
              {activity.map((a) => (
                <li key={`${a.code}-${a.status}-${a.date}`} className="flex gap-3">
                  <span className={cn("mt-1.5 size-2.5 shrink-0 rounded-full", STATUS_META[a.status].dot)} aria-hidden />
                  <div className="text-sm">
                    <p className="font-semibold"><T>{ACTIVITY_TITLE[a.status]}</T></p>
                    <p className="font-normal text-muted">#{a.code} <TranslatedText reportId={a.code} field="title">{a.title}</TranslatedText></p>
                    <p className="text-small font-normal text-muted"><LocalDate iso={a.date} kind="short" /></p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
