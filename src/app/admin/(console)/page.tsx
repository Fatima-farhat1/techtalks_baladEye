import { getSessionUser } from "@/server/auth/session";
import { TranslatedText } from "@/components/reports/TranslatedText";
import Link from "next/link";
import { CATEGORY_META } from "@/features/reports/constants";
import { Icon } from "@/features/reports/components/Icon";
import { reportTitle } from "@/features/reports/lib/format";
import { ReportDecisionButtons } from "@/features/admin/components/ActionButtons";
import { btn } from "@/features/admin/components/buttons";
import { AdminStatusPill } from "@/features/admin/components/AdminStatusPill";
import { ReportThumb } from "@/features/admin/components/ReportThumb";
import { EmptyState, PageHeading, card } from "@/features/admin/components/ui";
import {
  getAdminOverview,
  getAdminReport,
  listAdminReports,
  listEvidenceRequests,
  listFlags,
} from "@/features/admin/data/admin.service";
import { T, Trans, LocalDate } from "@/lib/i18n/T";

export default async function AdminOverviewPage() {
  const me = await getSessionUser();
  const [o, awaiting, evidence, flags] = await Promise.all([
    getAdminOverview(),
    listAdminReports(["pending", "under_review"]),
    listEvidenceRequests("pending"),
    listFlags("open"),
  ]);
  const flagged = await Promise.all(flags.slice(0, 3).map(async (f) => ({ f, r: await getAdminReport(f.reportId) })));

  const stats: [string, number, string][] = [
    ["Total reports", o.total, "bg-[color:var(--ink)]"],
    ["Pending", o.pending, "bg-[#6B7280]"],
    ["Under review", o.underReview, "bg-[color:var(--info)]"],
    ["Approved", o.approved, "bg-[color:var(--teal)]"],
    ["In progress", o.inProgress, "bg-[color:var(--amber)]"],
    ["Resolved", o.resolved, "bg-[color:var(--green)]"],
    ["Rejected", o.rejected, "bg-[color:var(--red)]"],
  ];

  return (
    <>
      <PageHeading
        title="Good day, Admin"
        description={
          <>
            <Trans text={o.awaitingReview === 1 ? "{n} report is waiting for review" : "{n} reports are waiting for review"} parts={{ n: o.awaitingReview }} />
            {" · "}
            <Trans text={o.pendingEvidence === 1 ? "{n} repair evidence request to verify." : "{n} repair evidence requests to verify."} parts={{ n: o.pendingEvidence }} />
          </>
        }
        right={
          <Link href="/admin/reviews" className={btn.primary}>
            <Icon name="shield" size={16} />
            <T>{"Open Review Queue"}</T>
          </Link>
        }
      />

      <ul className="grid grid-cols-2 gap-3 min-[700px]:grid-cols-4 xl:grid-cols-7">
        {stats.map(([label, n, dot]) => (
          <li key={label} className={`${card} flex flex-col p-4`}>
            <p className="flex min-h-10 items-center justify-center gap-2 text-center text-[13px] text-[color:var(--muted)]">
              <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${dot}`} />
              <T>{label}</T>
            </p>
            <p className="mt-auto whitespace-nowrap pt-1 text-center text-[28px] font-bold leading-tight tabular-nums">{n}</p>
          </li>
        ))}
      </ul>

      <section className={`${card} mt-6`}>
        <div className="flex items-center justify-between px-5 py-4">
          <h3 className="text-[17px] font-bold">
            <T>{"Waiting for review"}</T> <span className="ml-1 text-[color:var(--muted)]">{awaiting.length}</span>
          </h3>
          <Link href="/admin/reviews" className="text-[14px] font-semibold text-[color:var(--info)] hover:underline">
            <T>{"View all"}</T>
          </Link>
        </div>
        {awaiting.length === 0 ? (
          <div className="p-5 pt-0">
            <EmptyState title="Queue is clear" text="No reports are waiting for review." />
          </div>
        ) : (
          <ul>
            {awaiting.slice(0, 5).map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-4 border-t border-[color:var(--line)] px-5 py-3.5">
                <ReportThumb report={r} />
                <div className="min-w-[200px] flex-1">
                  <p className="font-bold leading-snug">{reportTitle(r)}</p>
                  <p className="text-[13px] text-[color:var(--muted)]">
                    #{r.id.toUpperCase()} · <T>{CATEGORY_META[r.category].label}</T> · <TranslatedText reportId={r.id} field="address">{r.locationName}</TranslatedText>, <T>{r.city}</T> · <LocalDate iso={r.submittedAt} />
                  </p>
                </div>
                <AdminStatusPill status={r.status} />
                <ReportDecisionButtons reportId={r.id} reportTitle={reportTitle(r)} size="sm" showDetails own={r.reporter.id === me?.id} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className={card}>
          <div className="flex items-center justify-between px-5 py-4">
            <h3 className="flex items-center gap-2 text-[17px] font-bold">
              <Icon name="flag" size={17} className="text-[color:var(--red)]" />
              <T>{"Flagged reports"}</T> <span className="text-[color:var(--muted)]">{o.openFlags}</span>
            </h3>
            <Link href="/admin/flagged" className="text-[14px] font-semibold text-[color:var(--info)] hover:underline">
              <T>{"View all"}</T>
            </Link>
          </div>
          {flagged.length === 0 ? (
            <p className="border-t border-[color:var(--line)] px-5 py-8 text-center text-[14px] text-[color:var(--muted)]"><T>{"No open flags."}</T></p>
          ) : (
            <ul>
              {flagged.map(({ f, r }) => (
                <li key={f.id} className="flex items-center justify-between gap-3 border-t border-[color:var(--line)] px-5 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-[14.5px] font-bold"><T>{f.reason}</T></p>
                    <p className="truncate text-[12.5px] text-[color:var(--muted)]">
                      #{f.reportId.toUpperCase()} · <Trans text={f.count === 1 ? "{n} flag" : "{n} flags"} parts={{ n: f.count }} />
                      {r ? ` · ${reportTitle(r)}` : ""}
                    </p>
                  </div>
                  <Link href="/admin/flagged" className={`${btn.outline} !px-3 !py-1.5 !text-[13px]`}>
                    <T>{"Review"}</T>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={card}>
          <div className="flex items-center justify-between px-5 py-4">
            <h3 className="flex items-center gap-2 text-[17px] font-bold">
              <Icon name="circlecheck" size={17} />
              <T>{"Completion requests"}</T> <span className="text-[color:var(--muted)]">{o.pendingEvidence}</span>
            </h3>
            <Link href="/admin/evidence" className="text-[14px] font-semibold text-[color:var(--info)] hover:underline">
              <T>{"View all"}</T>
            </Link>
          </div>
          {evidence.length === 0 ? (
            <p className="border-t border-[color:var(--line)] px-5 py-8 text-center text-[14px] text-[color:var(--muted)]"><T>{"No evidence to verify."}</T></p>
          ) : (
            <ul>
              {evidence.slice(0, 3).map((r) => (
                <li key={r.id} className="flex items-center gap-3 border-t border-[color:var(--line)] px-5 py-3">
                  <ReportThumb report={r} size={52} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14.5px] font-bold">{reportTitle(r)}</p>
                    <p className="truncate text-[12.5px] text-[color:var(--muted)]">
                      #{r.id.toUpperCase()} · <Trans text="sent by {name}" parts={{ name: <T>{r.evidence!.submittedBy}</T> }} />
                    </p>
                  </div>
                  <Link href={`/admin/evidence/${r.id}`} className={`${btn.cta} !px-3 !py-1.5 !text-[13px]`}>
                    <T>{"Review"}</T>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
