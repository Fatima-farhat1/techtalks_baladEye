import { getSessionUser } from "@/server/auth/session";
import { TranslatedText } from "@/components/reports/TranslatedText";
import Link from "next/link";
import { CATEGORY_META } from "@/features/reports/constants";
import { CategoryIcon, Icon } from "@/features/reports/components/Icon";
import { ReportImage } from "@/features/reports/components/ReportImage";
import { reportTitle } from "@/features/reports/lib/format";
import { ReportDecisionButtons } from "@/features/admin/components/ActionButtons";
import { btn } from "@/features/admin/components/buttons";
import { AdminStatusPill } from "@/features/admin/components/AdminStatusPill";
import { EmptyState, PageHeading, RejectionNote, Tabs, card, } from "@/features/admin/components/ui";
import { listAdminReports } from "@/features/admin/data/admin.service";
import type { AdminReport } from "@/features/admin/types";
import { T, Trans, LocalDate } from "@/lib/i18n/T";

/** TB-33: pending reports review page (+ rejected tab showing rejection reasons). */
export default async function ReviewQueuePage({ searchParams }: PageProps<"/admin/reviews">) {
  const sp = await searchParams;
  const me = await getSessionUser();
  const tab = sp.tab === "rejected" ? "rejected" : "awaiting";
  const [awaiting, rejected] = await Promise.all([
    listAdminReports(["pending", "under_review"]),
    listAdminReports(["rejected"]),
  ]);
  const list = tab === "awaiting" ? awaiting : rejected;

  return (
    <>
      <PageHeading
        title="Review queue"
        description="Check each submitted report. Approving publishes it on the public map. Rejecting needs a reason."
      />
      <Tabs
        basePath="/admin/reviews"
        active={tab}
        tabs={[
          { key: "awaiting", label: "Awaiting review", count: awaiting.length },
          { key: "rejected", label: "Rejected", count: rejected.length },
        ]}
      />

      {list.length === 0 ? (
        <EmptyState
          title={tab === "awaiting" ? "Queue is clear" : "No rejected reports"}
          text={tab === "awaiting" ? "No reports are waiting for review." : "Rejected reports and their reasons appear here."}
        />
      ) : (
        <ul className="grid gap-4">
          {list.map((r) => (
            <ReviewCard key={r.id} report={r} meId={me?.id} />
          ))}
        </ul>
      )}
    </>
  );
}

function ReviewCard({ report: r, meId }: { report: AdminReport; meId?: string }) {
  const title = reportTitle(r);
  return (
    <li className={`${card} overflow-hidden`}>
      <article className="grid grid-cols-1 gap-0 min-[760px]:grid-cols-[260px_minmax(0,1fr)]">
        <Link
          href={`/admin/reviews/${r.id}`}
          aria-label={`Open details: ${title}`}
          className="relative block aspect-[16/10] bg-[color:var(--sage)] min-[760px]:aspect-auto min-[760px]:min-h-[200px]"
        >
          <ReportImage report={r} sizes="260px" />
        </Link>
        <div className="flex flex-col gap-2.5 p-5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px] font-semibold">
            <span className="flex items-center gap-1.5">
              <CategoryIcon category={r.category} size={15} />
              <T>{CATEGORY_META[r.category].label}</T>
            </span>
            <span className="font-mono font-normal text-[color:var(--muted)]">#{r.id.toUpperCase()}</span>
            <AdminStatusPill status={r.status} />
          </div>
          <h3 className="text-[18px] font-bold leading-snug">{title}</h3>
          <p className="line-clamp-3 max-w-[70ch] text-[14.5px] leading-relaxed text-[color:var(--neutral-ink)]">{r.description}</p>
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-[color:var(--muted)]">
            <span className="inline-flex items-center gap-1.5">
              <Icon name="pin" size={14} />
              <TranslatedText reportId={r.id} field="address">{r.locationName}</TranslatedText>, <T>{r.city}</T>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Icon name="calendar" size={14} />
              <LocalDate iso={r.submittedAt} />
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Icon name="user" size={14} />
              {r.reporter.name}
            </span>
          </p>

          {r.status === "rejected" && r.rejection ? (
            <>
              <RejectionNote
                title="Rejected"
                reason={r.rejection.reason}
                message={r.rejection.message && <TranslatedText reportId={r.id} field="rejection">{r.rejection.message}</TranslatedText>}
                meta={<Trans text="By {name} · {date}" parts={{ name: r.rejection.by, date: <LocalDate iso={r.rejection.at} kind="datetime" /> }} />}
              />
              <div>
                <Link href={`/admin/reviews/${r.id}`} className={btn.outline}>
                  <T>{"Open details"}</T>
                </Link>
              </div>
            </>
          ) : (
            <div className="mt-1">
              <ReportDecisionButtons reportId={r.id} reportTitle={reportTitle(r)} showDetails own={r.reporter.id === meId} />
            </div>
          )}
        </div>
      </article>
    </li>
  );
}
