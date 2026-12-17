import { getSessionUser } from "@/server/auth/session";
import { TranslatedText } from "@/components/reports/TranslatedText";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RatingPanel } from "@/components/reports/RatingPanel";
import { CATEGORY_META } from "@/features/reports/constants";
import { CategoryIcon, Icon } from "@/features/reports/components/Icon";
import { ReportImage } from "@/features/reports/components/ReportImage";
import { reportTitle } from "@/features/reports/lib/format";
import { DeleteReportButton, ReportDecisionButtons } from "@/features/admin/components/ActionButtons";
import { btn } from "@/features/admin/components/buttons";
import { AdminStatusPill } from "@/features/admin/components/AdminStatusPill";
import { RejectionNote, Timeline, card, } from "@/features/admin/components/ui";
import { getAdminReport, listAdminReports, listMunicipalities } from "@/features/admin/data/admin.service";
import { T, Trans, LocalDate } from "@/lib/i18n/T";

/** Report details for moderators (TB-33): photo, category, description, location, history, decision. */
export default async function AdminReportDetailPage({ params }: PageProps<"/admin/reviews/[id]">) {
  const { id } = await params;
  const me = await getSessionUser();
  const r = await getAdminReport(id);
  if (!r) notFound();

  const queue = await listAdminReports(["pending", "under_review"]);
  const idx = queue.findIndex((x) => x.id === r.id);
  const prev = idx > 0 ? queue[idx - 1] : null;
  const next = idx >= 0 && idx < queue.length - 1 ? queue[idx + 1] : null;
  const title = reportTitle(r);
  const munis = await listMunicipalities();
  const muni = munis.find((m) => m.id === r.assignment?.municipalityId);
  const canDecide = r.status === "pending" || r.status === "under_review";
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${r.latitude},${r.longitude}`;

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Link href="/admin/reviews" className="inline-flex items-center gap-1.5 text-[14px] font-semibold hover:text-[color:var(--terra-ink)]">
          <Icon name="back" size={16} />
          <T>{"Back to review queue"}</T>
        </Link>
        {canDecide && (
          <div className="flex gap-2">
            {prev ? (
              <Link href={`/admin/reviews/${prev.id}`} className={btn.outline}>
                <Icon name="back" size={14} />
                <T>{"Previous"}</T>
              </Link>
            ) : null}
            {next ? (
              <Link href={`/admin/reviews/${next.id}`} className={btn.outline}>
                <T>{"Next in queue"}</T>
                <Icon name="arrow" size={14} />
              </Link>
            ) : null}
          </div>
        )}
      </div>

      <p className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px] font-semibold">
        <span className="flex items-center gap-1.5">
          <CategoryIcon category={r.category} size={15} />
          <T>{CATEGORY_META[r.category].label}</T>
        </span>
        <span className="font-mono font-normal text-[color:var(--muted)]">#{r.id.toUpperCase()}</span>
        <AdminStatusPill status={r.status} />
      </p>
      <h2 className="mt-2 text-[clamp(24px,3vw,30px)] font-bold leading-tight tracking-[-.01em]">{title}</h2>
      <p className="mt-1 text-[13.5px] text-[color:var(--muted)]">
        <Trans text="Submitted {date} by {name}" parts={{ date: <LocalDate iso={r.submittedAt} kind="datetime" />, name: r.reporter.name }} />
      </p>

      <div className="mt-5 grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="grid gap-5">
          <div className={`${card} p-3`}>
            <div className="relative aspect-[16/10] overflow-hidden rounded-[8px] bg-[color:var(--sage)]">
              <ReportImage report={r} sizes="(min-width:1024px) 700px, 100vw" priority />
            </div>
            {!r.imageUrl && <p className="px-1 pt-2 text-[13px] text-[color:var(--muted)]"><T>{"The reporter did not attach a photo."}</T></p>}
          </div>

          <section className={`${card} p-5`}>
            <h3 className="text-[17px] font-bold"><T>{"Description"}</T></h3>
            <p className="mt-2 max-w-[65ch] text-[15px] leading-[1.65] text-[color:var(--neutral-ink)]">{r.description}</p>
          </section>

          <section className={`${card} p-5`}>
            <h3 className="text-[17px] font-bold"><T>{"Location"}</T></h3>
            <p className="mt-2 text-[14.5px] font-semibold">
              <TranslatedText reportId={r.id} field="address">{r.locationName}</TranslatedText>, <T>{r.city}</T>
            </p>
            <p className="mt-0.5 font-mono text-[12.5px] text-[color:var(--muted)]">
              {r.latitude.toFixed(5)}° N, {r.longitude.toFixed(5)}° E
            </p>
            <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className={`${btn.outline} mt-3`}>
              <Icon name="map" size={15} />
              <T>{"Open in Google Maps"}</T>
            </a>
          </section>
        </div>

        <aside className="grid gap-5">
          <section className={`${card} p-5`}>
            <h3 className="text-[17px] font-bold"><T>{"Decision"}</T></h3>
            {canDecide ? (
              <>
                <p className="mb-4 mt-1 text-[13.5px] text-[color:var(--muted)]"><T>{"Approving publishes the report on the public map."}</T></p>
                <ReportDecisionButtons reportId={r.id} reportTitle={title} own={r.reporter.id === me?.id} />
              </>
            ) : r.status === "rejected" && r.rejection ? (
              <div className="mt-3">
                <RejectionNote
                  title="Rejected"
                  reason={r.rejection.reason}
                  message={r.rejection.message && <TranslatedText reportId={r.id} field="rejection">{r.rejection.message}</TranslatedText>}
                  meta={<Trans text="By {name} · {date}" parts={{ name: r.rejection.by, date: <LocalDate iso={r.rejection.at} kind="datetime" /> }} />}
                />
              </div>
            ) : (
              <p className="mt-2 text-[14px] text-[color:var(--muted)]">
                <T>{"This report was already approved"}</T>
                {muni ? ` and assigned to ${muni.name}` : ""}.
              </p>
            )}
          </section>

          {r.status === "resolved" && <RatingPanel reportId={r.id} />}

          <section className={`${card} p-5`}>
            <h3 className="text-[17px] font-bold"><T>{"Issue details"}</T></h3>
            <dl className="mt-3">
              {[
                ["Category", <T key="c">{CATEGORY_META[r.category].label}</T>],
                ["Reporter", r.reporter.name],
                ["Submitted", <LocalDate key="submitted" iso={r.submittedAt} />],
                ["City", <T key="city">{r.city}</T>],
                ...(muni ? [["Assigned to", <T key="m">{muni.name}</T>]] : []),
              ].map(([k, v]) => (
                <div key={k as string} className="flex justify-between gap-3 border-t border-[color:var(--line)] py-2.5 text-[14px]">
                  <dt className="text-[color:var(--muted)]"><T>{k as string}</T></dt>
                  <dd className="m-0 text-right font-semibold">{v}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className={`${card} p-5`}>
            <h3 className="mb-3 text-[17px] font-bold"><T>{"Report history"}</T></h3>
            <Timeline items={r.history} />
          </section>

          <section className={`${card} p-5`}>
            <h3 className="text-[17px] font-bold"><T>{"Delete report"}</T></h3>
            <p className="mb-4 mt-1 text-[13.5px] text-[color:var(--muted)]"><T>{"Removes the report for good, in any status."}</T></p>
            <DeleteReportButton reportId={r.id} reportTitle={title} />
          </section>
        </aside>
      </div>

      <p className="mt-5 flex items-start gap-2.5 rounded-[var(--r-sm)] bg-[color:var(--sage)] px-4 py-3 text-[13px] text-[color:var(--neutral-ink)]">
        <Icon name="info" size={16} className="mt-0.5 shrink-0" />
        <T>{"BaladEye moderators review reports and evidence. Their decisions are not official municipality verification and do not guarantee that a repair will take place."}</T>
      </p>
    </>
  );
}
