import Link from "next/link";
import { CATEGORY_META } from "@/features/reports/constants";
import { CategoryIcon } from "@/features/reports/components/Icon";
import { ReportImage } from "@/features/reports/components/ReportImage";
import { reportTitle } from "@/features/reports/lib/format";
import { btn } from "@/features/admin/components/ActionButtons";
import { EmptyState, PageHeading, Tabs, card, formatDateTime } from "@/features/admin/components/ui";
import { listEvidenceRequests } from "@/features/admin/data/admin.service";
import type { EvidenceStatus } from "@/features/admin/types";

const EV_PILL: Record<EvidenceStatus, { label: string; cls: string }> = {
  pending: { label: "Waiting for review", cls: "bg-[color:var(--terra-soft)] text-[color:var(--terra-ink)]" },
  approved: { label: "Evidence approved", cls: "bg-[color:var(--green-soft)] text-[color:var(--green-ink)]" },
  rejected: { label: "Evidence rejected", cls: "bg-[color:var(--red-soft)] text-[color:var(--red)]" },
};

export function EvidencePill({ status }: { status: EvidenceStatus }) {
  const m = EV_PILL[status];
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-[12.5px] font-semibold ${m.cls}`}>{m.label}</span>;
}

/** TB-35: repair evidence submitted by municipalities. */
export default async function EvidenceListPage({ searchParams }: PageProps<"/admin/evidence">) {
  const sp = await searchParams;
  const tab = sp.tab === "verified" ? "verified" : "pending";
  const [pending, approved, rejected] = await Promise.all([
    listEvidenceRequests("pending"),
    listEvidenceRequests("approved"),
    listEvidenceRequests("rejected"),
  ]);
  const verified = [...approved, ...rejected].sort((a, b) => b.evidence!.submittedAt.localeCompare(a.evidence!.submittedAt));
  const list = tab === "pending" ? pending : verified;

  return (
    <>
      <PageHeading
        title="Completion requests"
        description="Municipalities send photos and comments when a repair is done. Compare them with the original report, then approve or reject."
      />
      <Tabs
        basePath="/admin/evidence"
        active={tab}
        tabs={[
          { key: "pending", label: "To verify", count: pending.length },
          { key: "verified", label: "Verified", count: verified.length },
        ]}
      />
      {list.length === 0 ? (
        <EmptyState title="Nothing here" text="Repair evidence will appear here when municipalities submit it." />
      ) : (
        <ul className="grid gap-4">
          {list.map((r) => {
            const ev = r.evidence!;
            return (
              <li key={r.id} className={`${card} grid gap-4 p-4 min-[820px]:grid-cols-[minmax(0,320px)_minmax(0,1fr)]`}>
                <div className="grid grid-cols-2 gap-2">
                  <figure className="m-0">
                    <div className="relative aspect-[4/3] overflow-hidden rounded-[8px] bg-[color:var(--sage)]">
                      <ReportImage report={r} sizes="160px" iconSize={28} />
                      <figcaption className="absolute left-1.5 top-1.5 rounded bg-black/65 px-1.5 py-0.5 text-[10.5px] font-bold tracking-wide text-white">BEFORE</figcaption>
                    </div>
                  </figure>
                  <figure className="m-0">
                    <div className="relative aspect-[4/3] overflow-hidden rounded-[8px] bg-[color:var(--sage)]">
                      <ReportImage report={{ ...r, imageUrl: ev.afterPhotoUrl }} sizes="160px" iconSize={28} />
                      <figcaption className="absolute left-1.5 top-1.5 rounded bg-[color:var(--green)] px-1.5 py-0.5 text-[10.5px] font-bold tracking-wide text-white">AFTER</figcaption>
                    </div>
                  </figure>
                </div>
                <div className="flex min-w-0 flex-col gap-1.5">
                  <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] font-semibold">
                    <span className="flex items-center gap-1.5">
                      <CategoryIcon category={r.category} size={14} />
                      {CATEGORY_META[r.category].label}
                    </span>
                    <span className="font-mono font-normal text-[color:var(--muted)]">#{r.id.toUpperCase()}</span>
                    <EvidencePill status={ev.status} />
                  </p>
                  <h3 className="text-[17px] font-bold leading-snug">{reportTitle(r)}</h3>
                  <p className="text-[13px] text-[color:var(--muted)]">
                    Sent by {ev.submittedBy} · {formatDateTime(ev.submittedAt)}
                  </p>
                  <p className="line-clamp-2 text-[14px] text-[color:var(--neutral-ink)]">“{ev.comment}”</p>
                  {ev.status === "rejected" && ev.decision?.reason && (
                    <p className="text-[13px] font-semibold text-[color:var(--red)]">Rejected: {ev.decision.reason}</p>
                  )}
                  <div className="mt-auto pt-2">
                    <Link href={`/admin/evidence/${r.id}`} className={ev.status === "pending" ? btn.cta : btn.outline}>
                      {ev.status === "pending" ? "Review completion request" : "View result"}
                    </Link>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
