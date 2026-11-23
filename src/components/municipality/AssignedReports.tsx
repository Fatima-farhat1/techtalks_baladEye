"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ClipboardList, MapPin } from "lucide-react";
import { Button, buttonStyles, Card, CategoryIcon, EmptyState, ErrorMessage, LoadingState, StatusBadge } from "@/components/ui";
import { ReportThumb } from "@/components/reports/ReportThumb";
import { CATEGORY_META, STATUS_META } from "@/lib/constants";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Report, ReportStatus } from "@/types";

// Statuses a municipality works with. Pending/rejected reports are never assigned.
const FILTERS: ReportStatus[] = ["approved", "in_progress", "resolved"];

interface Props { reports: Report[] | null; loading: boolean; error: string | null; onRetry: () => void }

export function AssignedReports({ reports, loading, error, onRetry }: Props) {
  const [filter, setFilter] = useState<ReportStatus | "all">("all");
  const shown = useMemo(() => (reports ?? []).filter((r) => filter === "all" || r.status === filter), [reports, filter]);
  const count = (s: ReportStatus | "all") => (s === "all" ? reports?.length : reports?.filter((r) => r.status === s).length) ?? 0;

  return (
    <div>
      <div role="group" aria-label="Filter by status" className="flex flex-wrap gap-2">
        {(["all", ...FILTERS] as const).map((s) => (
          <button
            key={s} type="button" aria-pressed={filter === s} onClick={() => setFilter(s)}
            className={cn("flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold", filter === s ? "border-ink bg-ink text-white" : "border-line bg-white hover:bg-paper")}
          >
            {s === "all" ? "All" : STATUS_META[s].label}
            <span className={cn("rounded-full px-2 py-0.5 text-xs", filter === s ? "bg-white/20" : "bg-line/70")}>{count(s)}</span>
          </button>
        ))}
      </div>

      <div className="mt-5">
        {loading ? (
          <Card><LoadingState label="Loading assigned reports…" /></Card>
        ) : error ? (
          <ErrorMessage title="We couldn't load the assigned reports." message={error} onRetry={onRetry} />
        ) : shown.length === 0 ? (
          <Card padding="none">
            <EmptyState icon={ClipboardList} title="No reports here" description={filter === "all" ? "No reports have been assigned yet." : "No assigned reports have this status."}>
              {filter !== "all" && <Button variant="secondary" onClick={() => setFilter("all")}>Show all</Button>}
            </EmptyState>
          </Card>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2">
            {shown.map((r) => (
              <li key={r.id}>
                <Card padding="none" className="flex h-full flex-col overflow-hidden">
                  <div className="relative">
                    <ReportThumb report={r} className="h-40 w-full rounded-none" />
                    <StatusBadge status={r.status} className="absolute left-3 top-3 bg-white" />
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <p className="flex items-center gap-2 text-small text-muted">
                      <CategoryIcon category={r.category} size="sm" className="bg-transparent" />
                      <span className="font-semibold text-ink">{CATEGORY_META[r.category].label}</span> #{r.code}
                    </p>
                    <h2 className="mt-1 text-h3">{r.title}</h2>
                    <p className="mt-1 line-clamp-2 text-sm font-normal text-muted">{r.description}</p>
                    <p className="mt-2 flex items-center gap-1 text-small font-normal text-muted"><MapPin className="size-3.5" aria-hidden /> {r.address}</p>
                    <div className="mt-auto flex items-center justify-between pt-4">
                      <span className="text-small font-normal text-muted">{formatDate(r.submittedAt)}</span>
                      <Link href={`/municipality/reports/${r.id}`} className={buttonStyles({ variant: "outline", size: "sm" })}>Open report</Link>
                    </div>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
