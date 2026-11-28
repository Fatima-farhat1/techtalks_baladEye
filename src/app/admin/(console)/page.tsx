import Link from "next/link";
import { CATEGORY_META } from "@/features/reports/constants";
import { Icon } from "@/features/reports/components/Icon";
import { formatDate, reportTitle } from "@/features/reports/lib/format";
import { ReportDecisionButtons, btn } from "@/features/admin/components/ActionButtons";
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

export default async function AdminOverviewPage() {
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
        description={`${o.awaitingReview} report${o.awaitingReview === 1 ? " is" : "s are"} waiting for review · ${o.pendingEvidence} repair evidence request${o.pendingEvidence === 1 ? "" : "s"} to verify.`}
        right={
          <Link href="/admin/reviews" className={btn.primary}>
            <Icon name="shield" size={16} />
            Open Review Queue
          </Link>
        }
      />

      <ul className="grid grid-cols-2 gap-3 min-[700px]:grid-cols-4 xl:grid-cols-7">
        {stats.map(([label, n, dot]) => (
          <li key={label} className={`${card} p-4`}>
            <p className="flex items-center gap-2 text-[13px] text-[color:var(--muted)]">
              <span aria-hidden="true" className={`size-2 rounded-full ${dot}`} />
              {label}
            </p>
            <p className="mt-1 text-[28px] font-bold leading-tight">{n}</p>
          </li>
        ))}
      </ul>

      <section className={`${card} mt-6`}>
        <div className="flex items-center justify-between px-5 py-4">
          <h3 className="text-[17px] font-bold">
            Waiting for review <span className="ml-1 text-[color:var(--muted)]">{awaiting.length}</span>
          </h3>
          <Link href="/admin/reviews" className="text-[14px] font-semibold text-[color:var(--info)] hover:underline">
            View all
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
                    #{r.id.toUpperCase()} · {CATEGORY_META[r.category].label} · {r.locationName}, {r.city} · {formatDate(r.submittedAt)}
                  </p>
                </div>
                <AdminStatusPill status={r.status} />
                <ReportDecisionButtons reportId={r.id} reportTitle={reportTitle(r)} size="sm" showDetails />
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className={card}>
          <div className="flex items-center justify-between px-5 py-4">
            <h3 className="flex items-center gap-2 text-[17px] font-bold">
              <Icon name="flag" size={17} className="text-[color:var(--red)]" />
              Flagged reports <span className="text-[color:var(--muted)]">{o.openFlags}</span>
            </h3>
            <Link href="/admin/flagged" className="text-[14px] font-semibold text-[color:var(--info)] hover:underline">
              View all
            </Link>
          </div>
          {flagged.length === 0 ? (
            <p className="border-t border-[color:var(--line)] px-5 py-8 text-center text-[14px] text-[color:var(--muted)]">No open flags.</p>
          ) : (
            <ul>
              {flagged.map(({ f, r }) => (
                <li key={f.id} className="flex items-center justify-between gap-3 border-t border-[color:var(--line)] px-5 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-[14.5px] font-bold">{f.reason}</p>
                    <p className="truncate text-[12.5px] text-[color:var(--muted)]">
                      #{f.reportId.toUpperCase()} · {f.count} flag{f.count === 1 ? "" : "s"}
                      {r ? ` · ${reportTitle(r)}` : ""}
                    </p>
                  </div>
                  <Link href="/admin/flagged" className={`${btn.outline} !px-3 !py-1.5 !text-[13px]`}>
                    Review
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
              Completion requests <span className="text-[color:var(--muted)]">{o.pendingEvidence}</span>
            </h3>
            <Link href="/admin/evidence" className="text-[14px] font-semibold text-[color:var(--info)] hover:underline">
              View all
            </Link>
          </div>
          {evidence.length === 0 ? (
            <p className="border-t border-[color:var(--line)] px-5 py-8 text-center text-[14px] text-[color:var(--muted)]">No evidence to verify.</p>
          ) : (
            <ul>
              {evidence.slice(0, 3).map((r) => (
                <li key={r.id} className="flex items-center gap-3 border-t border-[color:var(--line)] px-5 py-3">
                  <ReportThumb report={r} size={52} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14.5px] font-bold">{reportTitle(r)}</p>
                    <p className="truncate text-[12.5px] text-[color:var(--muted)]">
                      #{r.id.toUpperCase()} · sent by {r.evidence!.submittedBy}
                    </p>
                  </div>
                  <Link href={`/admin/evidence/${r.id}`} className={`${btn.cta} !px-3 !py-1.5 !text-[13px]`}>
                    Review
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
