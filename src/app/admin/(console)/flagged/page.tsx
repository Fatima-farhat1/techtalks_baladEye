import { TranslatedText } from "@/components/reports/TranslatedText";
import Link from "next/link";
import { CATEGORY_META } from "@/features/reports/constants";
import { CategoryIcon, Icon } from "@/features/reports/components/Icon";
import { reportTitle } from "@/features/reports/lib/format";
import { btn } from "@/features/admin/components/ActionButtons";
import { AdminStatusPill } from "@/features/admin/components/AdminStatusPill";
import { FlagActions } from "@/features/admin/components/FlagActions";
import { ReportThumb } from "@/features/admin/components/ReportThumb";
import { EmptyState, PageHeading, Tabs, card } from "@/features/admin/components/ui";
import { getAdminReport, listFlags } from "@/features/admin/data/admin.service";
import { T, Trans, LocalDate } from "@/lib/i18n/T";

/** TB-37: reports flagged by residents + moderation controls. */
export default async function FlaggedPage({ searchParams }: PageProps<"/admin/flagged">) {
  const sp = await searchParams;
  const tab = sp.tab === "handled" ? "handled" : "open";
  const [open, dismissed, actioned] = await Promise.all([listFlags("open"), listFlags("dismissed"), listFlags("actioned")]);
  const handled = [...dismissed, ...actioned].sort((a, b) => b.flaggedAt.localeCompare(a.flaggedAt));
  const flags = tab === "open" ? open : handled;
  const rows = await Promise.all(flags.map(async (f) => ({ f, r: await getAdminReport(f.reportId) })));

  return (
    <>
      <PageHeading
        title="Flagged reports"
        description="Residents can flag a public report. Dismiss the flag if the report is fine, or unpublish it to review it again."
      />
      <Tabs
        basePath="/admin/flagged"
        active={tab}
        tabs={[
          { key: "open", label: "Open", count: open.length },
          { key: "handled", label: "Handled", count: handled.length },
        ]}
      />
      {rows.length === 0 ? (
        <EmptyState title="No flags" text={tab === "open" ? "No reports are flagged right now." : "Handled flags appear here."} />
      ) : (
        <ul className="grid gap-4">
          {rows.map(({ f, r }) => (
            <li key={f.id} className={`${card} p-5`}>
              <div className="flex flex-wrap items-start gap-4">
                {r && <ReportThumb report={r} size={88} />}
                <div className="min-w-[240px] flex-1">
                  <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] font-semibold">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[color:var(--red-soft)] px-2.5 py-1 text-[color:var(--red)]">
                      <Icon name="flag" size={13} />
                      <T>{f.reason}</T>
                    </span>
                    <span className="text-[color:var(--muted)]">
                      <Trans text={f.count === 1 ? "{n} flag" : "{n} flags"} parts={{ n: f.count }} /> · <LocalDate iso={f.flaggedAt} kind="datetime" />
                    </span>
                  </p>
                  {r ? (
                    <>
                      <h3 className="mt-2 text-[17px] font-bold leading-snug">{reportTitle(r)}</h3>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-[color:var(--muted)]">
                        <span className="flex items-center gap-1.5">
                          <CategoryIcon category={r.category} size={14} />
                          <T>{CATEGORY_META[r.category].label}</T>
                        </span>
                        <span className="font-mono">#{r.id.toUpperCase()}</span>
                        <span>
                          <TranslatedText reportId={r.id} field="address">{r.locationName}</TranslatedText>, <T>{r.city}</T>
                        </span>
                        <AdminStatusPill status={r.status} />
                      </p>
                    </>
                  ) : (
                    <p className="mt-2 text-[14px] text-[color:var(--muted)]"><T>{"The flagged report no longer exists."}</T></p>
                  )}
                  <p className="mt-3 rounded-[var(--r-sm)] bg-[color:var(--bg)] px-3 py-2.5 text-[14px] text-[color:var(--neutral-ink)]">
                    <b className="font-semibold"><T>{"What residents said:"}</T></b> {f.details}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[color:var(--line)] pt-4">
                {r && (
                  <Link href={`/admin/reviews/${r.id}`} className={btn.primary}>
                    <T>{"Open report"}</T>
                  </Link>
                )}
                {f.status === "open" && r ? (
                  <FlagActions flagId={f.id} reportTitle={reportTitle(r)} />
                ) : f.resolution ? (
                  <p className="text-[13px] text-[color:var(--muted)]">
                    {f.status === "dismissed" ? <T>{"Dismissed"}</T> : <T>{"Report unpublished"}</T>} by {f.resolution.by} ·{" "}
                    <LocalDate iso={f.resolution.at} kind="datetime" /> — {f.resolution.note}
                  </p>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
