import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CATEGORY_META } from "@/features/reports/constants";
import { getPublicReportById } from "@/features/reports/data/reports.service";
import { CategoryIcon, Icon } from "@/features/reports/components/Icon";
import { ReportImage } from "@/features/reports/components/ReportImage";
import { StatusPill } from "@/features/reports/components/StatusPill";
import { formatDate, reportTitle } from "@/features/reports/lib/format";

export const dynamic = "force-dynamic";

type Params = Promise<{ id: string }>;

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const report = await getPublicReportById((await params).id);
  return { title: report ? `${reportTitle(report)} | BaladEye` : "Report not found" };
}

const card = "rounded-[var(--r)] border border-[color:var(--line)] bg-[color:var(--surface)]";

/**
 * PUBLIC report details: /explore/[id]
 * Layout follows the "Report Details" design: back link + view-on-map, category
 * and #ID, title with status badge, photo card, description, and a side column
 * with details. Non-public (pending, under review, rejected) and unknown ids
 * both return 404, so their existence is never revealed.
 * `reportHref()` in ReportPreview.tsx is the only place the URL is built.
 */
export default async function PublicReportPage({ params }: { params: Params }) {
  const report = await getPublicReportById((await params).id);
  if (!report) notFound();

  const mapHref = `/explore?report=${encodeURIComponent(report.id)}`;
  const facts: [string, string][] = [
    ["Category", CATEGORY_META[report.category].label],
    ["Submitted", formatDate(report.submittedAt)],
    ["Report ID", `#${report.id.toUpperCase()}`],
    ["City", report.city],
  ];

  return (
    <div className="mx-auto w-full max-w-[1100px] px-4 pb-20 pt-6 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/explore"
          className="inline-flex items-center gap-1.5 text-[14px] font-semibold hover:text-[color:var(--terra-ink)]"
        >
          <Icon name="back" size={16} />
          Back to Reports
        </Link>
        <Link
          href={mapHref}
          className="inline-flex items-center gap-1.5 rounded-[var(--r-sm)] border border-[color:var(--line)] bg-[color:var(--surface)] px-3.5 py-2 text-[14px] font-semibold hover:border-[color:var(--ink)]"
        >
          <Icon name="map" size={15} />
          View on Map
        </Link>
      </div>

      <p className="mt-5 flex items-center gap-2 text-[13.5px] font-semibold text-[color:var(--muted)]">
        <CategoryIcon category={report.category} size={15} />
        {CATEGORY_META[report.category].label}
        <span className="font-mono font-normal">#{report.id.toUpperCase()}</span>
      </p>
      <div className="mt-1.5 flex flex-wrap items-start justify-between gap-3">
        <h1 className="max-w-[28em] text-[clamp(24px,3vw,32px)] font-bold leading-[1.2] tracking-[-.01em]">
          {reportTitle(report)}
        </h1>
        <StatusPill status={report.status} className="mt-1 !px-3 !py-1.5 !text-[13.5px]" />
      </div>
      <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13.5px] text-[color:var(--muted)]">
        <span className="inline-flex items-center gap-1.5">
          <Icon name="pin" size={15} />
          {report.locationName}, {report.city}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Icon name="calendar" size={15} />
          Submitted {formatDate(report.submittedAt)}
        </span>
      </p>

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <div className="grid gap-5">
          <div className={`${card} p-3`}>
            <div className="relative aspect-[16/10] overflow-hidden rounded-[8px] bg-[color:var(--sage)]">
              <ReportImage report={report} sizes="(min-width: 1024px) 700px, 100vw" priority />
              <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-black/60 px-2.5 py-1 text-[12px] font-semibold text-white">
                <Icon name="camera" size={13} />
                Original photo
              </span>
            </div>
          </div>
          <section className={`${card} p-5`}>
            <h2 className="text-[17px] font-semibold">Description</h2>
            <p className="mt-2 max-w-[62ch] text-[15px] leading-[1.65] text-[color:var(--neutral-ink)]">
              {report.description}
            </p>
          </section>
        </div>

        <aside className="grid gap-5">
          <section className={`${card} p-5`}>
            <h2 className="text-[16px] font-semibold">Details</h2>
            <dl className="mt-3">
              {facts.map(([k, v]) => (
                <div
                  key={k}
                  className="flex justify-between gap-3 border-t border-[color:var(--line)] py-2.5 text-[14px]"
                >
                  <dt className="text-[color:var(--muted)]">{k}</dt>
                  <dd className="m-0 min-w-0 text-right font-semibold">{v}</dd>
                </div>
              ))}
            </dl>
          </section>
          <section className={`${card} p-5`}>
            <h2 className="text-[16px] font-semibold">Location</h2>
            <p className="mt-1 text-[14px] font-semibold">
              {report.locationName}, {report.city}
            </p>
            <p className="mt-0.5 font-mono text-[12.5px] text-[color:var(--muted)]">
              {report.latitude.toFixed(5)}° N, {report.longitude.toFixed(5)}° E
            </p>
            <Link
              href={mapHref}
              className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-[var(--r-sm)] bg-[color:var(--brand)] px-4 py-2.5 text-[14.5px] font-semibold text-[color:var(--on-brand)] hover:bg-[#1c3358]"
            >
              <Icon name="map" size={16} />
              View on Map
            </Link>
          </section>
        </aside>
      </div>

      <p className="mt-5 flex items-start gap-2.5 rounded-[var(--r-sm)] bg-[color:var(--sage)] px-4 py-3 text-[13px] text-[color:var(--neutral-ink)]">
        <Icon name="shield" size={16} className="mt-0.5 shrink-0" />
        BaladEye moderators review reports before they are published. Their
        decisions are not official municipality verification and do not
        guarantee that a repair will take place. The identity of the person who
        reported is never shown.
      </p>
    </div>
  );
}
