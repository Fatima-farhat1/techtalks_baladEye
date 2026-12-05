import { TranslatedText } from "@/components/reports/TranslatedText";
import Link from "next/link";
import { CATEGORY_META } from "@/features/reports/constants";
import { CategoryIcon, Icon } from "@/features/reports/components/Icon";
import { reportTitle } from "@/features/reports/lib/format";
import { AdminStatusPill } from "@/features/admin/components/AdminStatusPill";
import { AssignControl } from "@/features/admin/components/AssignControl";
import { ReportThumb } from "@/features/admin/components/ReportThumb";
import { EmptyState, PageHeading, Tabs, card } from "@/features/admin/components/ui";
import { listAdminReports, listMunicipalities } from "@/features/admin/data/admin.service";
import { T, LocalDate } from "@/lib/i18n/T";

/** TB-34: approved reports -> choose a municipality -> Assign -> show who it is assigned to. */
export default async function AssignmentsPage({ searchParams }: PageProps<"/admin/assignments">) {
  const sp = await searchParams;
  const tab = sp.tab === "assigned" ? "assigned" : "ready";
  const [approved, all, munis] = await Promise.all([
    listAdminReports(["approved"]),
    listAdminReports(["in_progress", "resolved"]),
    listMunicipalities(),
  ]);
  const assigned = all.filter((r) => r.assignment);
  const list = tab === "ready" ? approved : assigned;
  const nameOf = (id?: string) => munis.find((m) => m.id === id)?.name ?? "Unknown";

  return (
    <>
      <PageHeading
        title="Assign reports"
        description="Send approved reports to the municipality responsible. Assigning moves the report to In Progress."
      />
      <Tabs
        basePath="/admin/assignments"
        active={tab}
        tabs={[
          { key: "ready", label: "Ready to assign", count: approved.length },
          { key: "assigned", label: "Assigned", count: assigned.length },
        ]}
      />

      {list.length === 0 ? (
        <EmptyState
          title={tab === "ready" ? "Nothing to assign" : "No assignments yet"}
          text={tab === "ready" ? "Approved reports that need a municipality appear here." : "Assigned reports appear here."}
        />
      ) : (
        <ul className="grid gap-3">
          {list.map((r) => {
            const suggested = munis.find((m) => m.cities.includes(r.city))?.id ?? "";
            return (
              <li key={r.id} className={`${card} flex flex-wrap items-center gap-4 p-4`}>
                <ReportThumb report={r} size={84} />
                <div className="min-w-[220px] flex-1">
                  <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] font-semibold">
                    <span className="flex items-center gap-1.5">
                      <CategoryIcon category={r.category} size={14} />
                      <T>{CATEGORY_META[r.category].label}</T>
                    </span>
                    <span className="font-mono font-normal text-[color:var(--muted)]">#{r.id.toUpperCase()}</span>
                    <AdminStatusPill status={r.status} />
                  </p>
                  <h3 className="mt-1 text-[16.5px] font-bold leading-snug">{reportTitle(r)}</h3>
                  <p className="mt-0.5 flex flex-wrap gap-x-4 text-[13px] text-[color:var(--muted)]">
                    <span className="inline-flex items-center gap-1.5">
                      <Icon name="pin" size={14} />
                      <TranslatedText reportId={r.id} field="address">{r.locationName}</TranslatedText>, <T>{r.city}</T>
                    </span>
                    <span><LocalDate iso={r.submittedAt} /></span>
                  </p>
                  <Link href={`/admin/reviews/${r.id}`} className="mt-1 inline-block text-[13px] font-semibold text-[color:var(--info)] hover:underline">
                    <T>{"Open details"}</T>
                  </Link>
                </div>

                {tab === "ready" ? (
                  <AssignControl reportId={r.id} municipalities={munis} suggestedId={suggested} />
                ) : (
                  <div className="rounded-[var(--r-sm)] bg-[color:var(--sage)] px-4 py-2.5 text-[13.5px]">
                    <p className="text-[12px] font-semibold uppercase tracking-[.05em] text-[color:var(--muted)]"><T>{"Assigned to"}</T></p>
                    <p className="flex items-center gap-1.5 font-bold">
                      <Icon name="building" size={15} />
                      {nameOf(r.assignment?.municipalityId)}
                    </p>
                    {r.assignment && <p className="text-[12.5px] text-[color:var(--muted)]"><LocalDate iso={r.assignment.at} kind="datetime" /></p>}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
