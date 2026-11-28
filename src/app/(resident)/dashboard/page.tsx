"use client";

import Link from "next/link";
import { Camera, FileText } from "lucide-react";
import { useCurrentUser } from "@/components/layout/RoleLayout";
import { MyReportsPanel } from "@/components/reports/MyReportsPanel";
import { buttonStyles, Card } from "@/components/ui";
import { getMyReports } from "@/lib/api/reports";
import { STATUS_META } from "@/lib/constants";
import { formatShortDate } from "@/lib/format";
import { useAsync } from "@/lib/hooks/useAsync";
import { cn } from "@/lib/utils";
import type { ReportStatus } from "@/types";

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
  const { data: reports, loading, error, reload } = useAsync(getMyReports);

  const count = (s: ReportStatus) => reports?.filter((r) => r.status === s).length ?? 0;
  const total = reports?.length ?? 0;
  const summary = [
    `You've submitted ${total} ${total === 1 ? "report" : "reports"}.`,
    count("in_progress") ? `${count("in_progress")} ${count("in_progress") === 1 ? "is" : "are"} being worked on` : "",
    count("pending") + count("under_review") ? `${count("pending") + count("under_review")} waiting for review` : "",
  ].filter(Boolean);
  const summaryText = summary.length > 2 ? `${summary[0]} ${summary[1]} and ${summary[2]}.` : summary.join(" ") ;

  const activity = (reports ?? [])
    .flatMap((r) => r.history.map((h) => ({ ...h, code: r.code, title: r.title })))
    .sort((a, b) => +new Date(b.date) - +new Date(a.date))
    .slice(0, 5);

  return (
    <div className="container-page py-8">
      <p className="text-sm font-normal text-muted">
        {new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
      </p>
      <div className="mt-1 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-h1">{greeting()}, {user.fullName.split(" ")[0]}</h1>
          {!loading && !error && <p className="mt-1 text-body font-normal text-muted">{summaryText}</p>}
        </div>
        <Link href="/report/new" className={buttonStyles({ variant: "primary", size: "lg", className: "w-full sm:w-auto" })}>
          <Camera className="size-5" aria-hidden /> Report an Issue
        </Link>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-8">
        <div className="rounded-xl bg-ink p-4 text-white">
          <p className="flex items-center gap-2 text-small"><FileText className="size-4" aria-hidden /> My Reports</p>
          <p className="mt-2 text-3xl font-bold">{loading ? "–" : total}</p>
        </div>
        {STATUSES.map((s) => (
          <Card key={s} padding="md">
            <p className="flex items-center gap-2 text-small text-muted"><span className={cn("size-2 rounded-full", STATUS_META[s].dot)} aria-hidden /> {STATUS_META[s].label}</p>
            <p className="mt-2 text-3xl font-bold">{loading ? "–" : count(s)}</p>
          </Card>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
        <MyReportsPanel reports={reports} loading={loading} error={error} onRetry={reload} />
        <Card className="h-fit">
          <h2 className="text-h3">Recent activity</h2>
          {activity.length === 0 ? (
            <p className="mt-3 text-sm font-normal text-muted">Updates on your reports will appear here.</p>
          ) : (
            <ul className="mt-4 space-y-4">
              {activity.map((a) => (
                <li key={`${a.code}-${a.status}-${a.date}`} className="flex gap-3">
                  <span className={cn("mt-1.5 size-2.5 shrink-0 rounded-full", STATUS_META[a.status].dot)} aria-hidden />
                  <div className="text-sm">
                    <p className="font-semibold">{ACTIVITY_TITLE[a.status]}</p>
                    <p className="font-normal text-muted">#{a.code} {a.title}</p>
                    <p className="text-small font-normal text-muted">{formatShortDate(a.date)}</p>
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
