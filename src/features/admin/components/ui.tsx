import Link from "next/link";
import { Icon } from "@/features/reports/components/Icon";
import { Note, T, Trans } from "@/lib/i18n/T";

export const card = "rounded-[var(--r)] border border-[color:var(--line)] bg-[color:var(--surface)]";

/** Beirut-time date + time, same on server and client. */
export function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Beirut",
  });
}

export function PageHeading({
  title,
  description,
  right,
}: {
  title: string;
  /** A string is translated here; pass <Trans> for text with numbers in it. */
  description?: React.ReactNode;
  right?: React.ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="text-[26px] font-bold leading-tight tracking-[-.01em]"><T>{title}</T></h2>
        {description && <p className="mt-1 max-w-[60ch] text-[14.5px] text-[color:var(--muted)]">{typeof description === "string" ? <T>{description}</T> : description}</p>}
      </div>
      {right}
    </div>
  );
}

/** Tab links driven by a ?tab= search param (server rendered, no client state). */
export function Tabs({
  tabs,
  active,
  basePath,
}: {
  tabs: { key: string; label: string; count: number }[];
  active: string;
  basePath: string;
}) {
  return (
    <div role="tablist" className="mb-5 flex gap-1 border-b border-[color:var(--line)]">
      {tabs.map((t) => {
        const on = t.key === active;
        return (
          <Link
            key={t.key}
            role="tab"
            aria-selected={on}
            href={`${basePath}?tab=${t.key}`}
            className={`-mb-px flex items-center gap-2 border-b-2 px-4 py-2.5 text-[14.5px] font-semibold ${
              on ? "border-[color:var(--terra)] text-[color:var(--ink)]" : "border-transparent text-[color:var(--muted)] hover:text-[color:var(--ink)]"
            }`}
          >
            <T>{t.label}</T>
            <span className="rounded-full bg-[color:var(--sage)] px-2 py-0.5 text-[12px] font-bold text-[color:var(--neutral-ink)]">
              {t.count}
            </span>
          </Link>
        );
      })}
    </div>
  );
}

export function EmptyState({ title, text }: { title: string; text: string }) {
  return (
    <div className="grid place-items-center rounded-[var(--r)] border border-dashed border-[color:var(--line)] bg-[color:var(--surface)] px-5 py-16 text-center">
      <div>
        <span className="mx-auto mb-3 grid size-12 place-items-center rounded-full bg-[color:var(--green-soft)] text-[color:var(--green)]">
          <Icon name="circlecheck" size={24} />
        </span>
        <b className="block text-[17px]"><T>{title}</T></b>
        <p className="mt-1 text-[14px] text-[color:var(--muted)]"><T>{text}</T></p>
      </div>
    </div>
  );
}

const DOT: Record<string, string> = {
  neutral: "bg-[#6B7280]",
  info: "bg-[color:var(--info)]",
  good: "bg-[color:var(--green)]",
  warn: "bg-[color:var(--amber)]",
  bad: "bg-[color:var(--red)]",
};

/** Vertical status timeline (design system "Status timeline"). */
export function Timeline({
  items,
}: {
  items: { label: string; tone: string; note?: string; at: string }[];
}) {
  return (
    <ol className="m-0 list-none p-0">
      {items.map((h, i) => (
        <li key={i} className="relative flex gap-3 pb-4 last:pb-0">
          {i < items.length - 1 && (
            <span aria-hidden="true" className="absolute left-[8px] top-5 h-[calc(100%-12px)] w-px bg-[color:var(--line)]" />
          )}
          <span className={`mt-1 grid size-[18px] shrink-0 place-items-center rounded-full text-white ${DOT[h.tone]}`}>
            <Icon name="check" size={11} strokeWidth={3} />
          </span>
          <div className="min-w-0 text-[13.5px]">
            <p>
              <b><T>{h.label}</T></b> <span className="text-[color:var(--muted)]">{formatDateTime(h.at)}</span>
            </p>
            {h.note && <p className="text-[color:var(--muted)]"><Note>{h.note}</Note></p>}
          </div>
        </li>
      ))}
    </ol>
  );
}

export function RejectionNote({
  title,
  reason,
  message,
  meta,
}: {
  title: string;
  reason: string;
  message?: string;
  meta?: React.ReactNode;
}) {
  return (
    <div className="rounded-[var(--r-sm)] border border-[#EFC3BF] bg-[color:var(--red-soft)] px-4 py-3 text-[14px]">
      <p className="flex items-center gap-2 font-bold text-[color:var(--red)]">
        <Icon name="x" size={15} />
        <T>{title}</T>: <T>{reason}</T>
      </p>
      {message && <p className="mt-1 text-[color:var(--neutral-ink)]">{message}</p>}
      {meta && <p className="mt-1 text-[12.5px] text-[color:var(--muted)]">{meta}</p>}
    </div>
  );
}
