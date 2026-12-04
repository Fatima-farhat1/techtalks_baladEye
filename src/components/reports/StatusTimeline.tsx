import { Check } from "lucide-react";
import { STATUS_META } from "@/lib/constants";
import { } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ReportStatus, StatusHistoryEntry } from "@/types";
import { Note, T, LocalDate } from "@/lib/i18n/T";

const FLOW: ReportStatus[] = ["pending", "under_review", "approved", "in_progress", "waiting_confirmation", "resolved"];

/** History of status changes, followed by the steps that haven't happened yet. */
export function StatusTimeline({ history, status }: { history: StatusHistoryEntry[]; status: ReportStatus }) {
  const done = [...history].sort((a, b) => +new Date(a.date) - +new Date(b.date));
  const last = done[done.length - 1]?.status ?? status;
  const upcoming = last === "rejected" ? [] : FLOW.slice(FLOW.indexOf(last) + 1);

  return (
    <ol className="space-y-0">
      {done.map((entry, i) => {
        const isLast = i === done.length - 1 && upcoming.length === 0;
        return (
          <li key={`${entry.status}-${entry.date}`} className="relative flex gap-3 pb-6 last:pb-0">
            {!isLast && <span className="absolute left-[11px] top-6 h-full w-px bg-line" aria-hidden />}
            <span className={cn("z-10 flex size-6 shrink-0 items-center justify-center rounded-full text-white", STATUS_META[entry.status].dot)}>
              <Check className="size-3.5" aria-hidden />
            </span>
            <div className="text-sm">
              <p><span className="font-bold"><T>{STATUS_META[entry.status].label}</T></span> <span className="font-normal text-muted"><LocalDate iso={entry.date} kind="short" /></span></p>
              {entry.comment && <p className="mt-0.5 font-normal text-muted"><Note>{entry.comment}</Note></p>}
            </div>
          </li>
        );
      })}
      {upcoming.map((s, i) => (
        <li key={s} className="relative flex gap-3 pb-6 last:pb-0">
          {i < upcoming.length - 1 && <span className="absolute left-[11px] top-6 h-full w-px bg-line" aria-hidden />}
          <span className="z-10 size-6 shrink-0 rounded-full border-2 border-line bg-white" aria-hidden />
          <p className="text-sm"><span className="font-semibold text-muted"><T>{STATUS_META[s].label}</T></span> <span className="font-normal text-muted"><T>{"Not yet"}</T></span></p>
        </li>
      ))}
    </ol>
  );
}
