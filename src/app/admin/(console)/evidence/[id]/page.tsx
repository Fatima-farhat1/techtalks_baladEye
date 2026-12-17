import { getSessionUser } from "@/server/auth/session";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CATEGORY_META } from "@/features/reports/constants";
import { CategoryIcon, Icon } from "@/features/reports/components/Icon";
import { ReportImage } from "@/features/reports/components/ReportImage";
import { reportTitle } from "@/features/reports/lib/format";
import { EvidenceDecisionButtons } from "@/features/admin/components/ActionButtons";
import { btn } from "@/features/admin/components/buttons";
import { AdminStatusPill } from "@/features/admin/components/AdminStatusPill";
import { RejectionNote, card, } from "@/features/admin/components/ui";
import { getAdminReport } from "@/features/admin/data/admin.service";
import { EvidencePill } from "@/features/admin/components/EvidencePill";
import { T, Trans, LocalDate } from "@/lib/i18n/T";

/** TB-35: original vs after-repair photos, municipality comment, verify actions and result. */
export default async function EvidenceDetailPage({ params }: PageProps<"/admin/evidence/[id]">) {
  const { id } = await params;
  const me = await getSessionUser();
  const r = await getAdminReport(id);
  if (!r || !r.evidence) notFound();
  const ev = r.evidence;
  const title = reportTitle(r);

  const checks: { ok: boolean; text: string; m?: number }[] = [
    // Municipal uploads may not include a location, so this check only shows when it is known.
    ...(ev.distanceFromPinM === undefined
      ? []
      : [{ ok: ev.distanceFromPinM <= 25, text: "After-photo taken {m} m from the report pin", m: ev.distanceFromPinM }]),
    { ok: new Date(ev.submittedAt) > new Date(r.submittedAt), text: "Photo sent after the report was submitted" },
    { ok: Boolean(r.assignment), text: "Sent by the assigned municipality" },
    { ok: ev.comment.trim().length > 20, text: "Municipality left a repair comment" },
  ];

  return (
    <>
      <Link href="/admin/evidence" className="mb-4 inline-flex items-center gap-1.5 text-[14px] font-semibold hover:text-[color:var(--terra-ink)]">
        <Icon name="back" size={16} />
        <T>{"Back to completion requests"}</T>
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px] font-semibold">
            <span className="flex items-center gap-1.5">
              <CategoryIcon category={r.category} size={15} />
              <T>{CATEGORY_META[r.category].label}</T>
            </span>
            <span className="font-mono font-normal text-[color:var(--muted)]">#{r.id.toUpperCase()}</span>
            <AdminStatusPill status={r.status} />
            <EvidencePill status={ev.status} />
          </p>
          <h2 className="mt-2 text-[clamp(24px,3vw,30px)] font-bold leading-tight tracking-[-.01em]">{title}</h2>
          <p className="mt-1 text-[13.5px] text-[color:var(--muted)]">
            <Trans text="Completion request sent {date} by {name}" parts={{ date: <LocalDate iso={ev.submittedAt} kind="datetime" />, name: <T>{ev.submittedBy}</T> }} />
          </p>
        </div>
        <Link href={`/admin/reviews/${r.id}`} className={btn.outline}>
          <Icon name="list" size={15} />
          <T>{"Open report"}</T>
        </Link>
      </div>

      <section className={`${card} mt-5 p-5`}>
        <h3 className="text-[17px] font-bold"><T>{"Evidence comparison"}</T></h3>
        <div className="mt-4 grid grid-cols-1 gap-4 min-[700px]:grid-cols-2">
          <figure className="m-0">
            <div className="relative aspect-[4/3] overflow-hidden rounded-[var(--r-sm)] bg-[color:var(--sage)]">
              <ReportImage report={r} sizes="(min-width:700px) 50vw, 100vw" />
              <span className="absolute left-3 top-3 rounded bg-black/65 px-2 py-1 text-[11.5px] font-bold tracking-wide text-white"><T>{"BEFORE"}</T></span>
            </div>
            <figcaption className="mt-2 text-[12.5px] text-[color:var(--muted)]">
              <LocalDate iso={r.submittedAt} /> · <T>{"original report photo"}</T>
            </figcaption>
          </figure>
          <figure className="m-0">
            <div className="relative aspect-[4/3] overflow-hidden rounded-[var(--r-sm)] bg-[color:var(--sage)]">
              <ReportImage report={{ ...r, imageUrl: ev.afterPhotoUrl }} sizes="(min-width:700px) 50vw, 100vw" />
              <span className="absolute left-3 top-3 rounded bg-[color:var(--green)] px-2 py-1 text-[11.5px] font-bold tracking-wide text-white"><T>{"AFTER"}</T></span>
            </div>
            <figcaption className="mt-2 text-[12.5px] text-[color:var(--muted)]">
              <LocalDate iso={ev.submittedAt} kind="datetime" />
              {ev.distanceFromPinM !== undefined && ` · ${ev.distanceFromPinM} m from report pin`}
            </figcaption>
          </figure>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-5 min-[900px]:grid-cols-[minmax(0,1fr)_minmax(0,320px)]">
          <div>
            <h4 className="text-[14px] font-bold"><T>{"Municipality repair comment"}</T></h4>
            <p className="mt-2 rounded-[var(--r-sm)] bg-[color:var(--bg)] px-4 py-3 text-[14.5px] leading-relaxed text-[color:var(--neutral-ink)]">“{ev.comment}”</p>
            <p className="mt-1.5 text-[12.5px] text-[color:var(--muted)]">— <T>{ev.submittedBy}</T></p>
          </div>
          <ul className="grid content-start gap-2.5 text-[14px]">
            {checks.map((c) => (
              <li key={c.text} className="flex items-start gap-2.5">
                <Icon name={c.ok ? "circlecheck" : "alert"} size={17} className={`mt-0.5 shrink-0 ${c.ok ? "text-[color:var(--green)]" : "text-[color:var(--amber)]"}`} />
                <Trans text={c.text} parts={{ m: c.m }} />
              </li>
            ))}
          </ul>
        </div>
      </section>

      <div className="mt-5 grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section className={`${card} p-5`}>
          <h3 className="text-[17px] font-bold">{ev.status === "pending" ? <T>{"Decision"}</T> : <T>{"Verification result"}</T>}</h3>
          {ev.status === "pending" ? (
            <>
              <p className="mb-4 mt-1 text-[13.5px] text-[color:var(--muted)]">
                <Trans text="Approving marks the report {resolved} and opens it for repair ratings. Rejecting needs a reason." parts={{ resolved: <b><T>{"Resolved"}</T></b> }} />
              </p>
              <EvidenceDecisionButtons reportId={r.id} reportTitle={title} own={r.reporter.id === me?.id} />
            </>
          ) : ev.status === "approved" ? (
            <p className="mt-3 flex items-start gap-2 rounded-[var(--r-sm)] bg-[color:var(--green-soft)] px-4 py-3 text-[14px] font-semibold text-[color:var(--green-ink)]">
              <Icon name="circlecheck" size={17} className="mt-0.5 shrink-0" />
              <span>
                {ev.decision ? (
                  <Trans text="Evidence approved by {name} on {date}. The report is Resolved." parts={{ name: ev.decision.by, date: <LocalDate iso={ev.decision.at} kind="datetime" /> }} />
                ) : (
                  <T>{"Evidence approved. The report is Resolved."}</T>
                )}
              </span>
            </p>
          ) : (
            <div className="mt-3">
              <RejectionNote
                title="Evidence rejected"
                reason={ev.decision?.reason ?? "No reason recorded"}
                message={ev.decision?.message}
                meta={ev.decision ? <Trans text="By {name} · {date}" parts={{ name: ev.decision.by, date: <LocalDate iso={ev.decision.at} kind="datetime" /> }} /> : undefined}
              />
              <p className="mt-2 text-[13px] text-[color:var(--muted)]"><T>{"The report stays In Progress until new evidence is approved."}</T></p>
            </div>
          )}
        </section>
        <p className="flex items-start gap-2.5 rounded-[var(--r-sm)] bg-[color:var(--sage)] px-4 py-3 text-[13px] text-[color:var(--neutral-ink)]">
          <Icon name="info" size={16} className="mt-0.5 shrink-0" />
          <T>{"BaladEye moderators review reports and evidence. Their decisions are not official municipality verification and do not guarantee that a repair will take place."}</T>
        </p>
      </div>
    </>
  );
}
