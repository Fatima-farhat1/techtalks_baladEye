import Link from "next/link";
import { Icon } from "@/features/reports/components/Icon";

export const card = "rounded-(--r) border border-(--line) bg-(--surface)";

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
  description?: string;
  right?: React.ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="text-[26px] font-bold leading-tight tracking-[-.01em]">{title}</h2>
        {description && <p className="mt-1 max-w-[60ch] text-[14.5px] text-(--muted)">{description}</p>}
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
    <div role="tablist" className="mb-5 flex gap-1 border-b border-(--line)">
      {tabs.map((t) => {
        const on = t.key === active;
        return (
          <Link
            key={t.key}
            role="tab"
            aria-selected={on}
            href={`${basePath}?tab=${t.key}`}
            className={`-mb-px flex items-center gap-2 border-b-2 px-4 py-2.5 text-[14.5px] font-semibold ${
              on ? "border-(--terra) text-(--ink)" : "border-transparent text-(--muted) hover:text-(--ink)"
            }`}
          >
            {t.label}
            <span className="rounded-full bg-(--sage) px-2 py-0.5 text-[12px] font-bold text-(--neutral-ink)">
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
    <div className="grid place-items-center rounded-(--r) border border-dashed border-(--line) bg-(--surface) px-5 py-16 text-center">
      <div>
        <span className="mx-auto mb-3 grid size-12 place-items-center rounded-full bg-(--green-soft) text-(--green)">
          <Icon name="circlecheck" size={24} />
        </span>
        <b className="block text-[17px]">{title}</b>
        <p className="mt-1 text-[14px] text-(--muted)">{text}</p>
      </div>
    </div>
  );
}

const DOT: Record<string, string> = {
  neutral: "bg-[#6B7280]",
  info: "bg-(--info)",
  good: "bg-(--green)",
  warn: "bg-(--amber)",
  bad: "bg-(--red)",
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
            <span aria-hidden="true" className="absolute left-[8px] top-5 h-[calc(100%-12px)] w-px bg-(--line)" />
          )}
          <span className={`mt-1 grid size-[18px] shrink-0 place-items-center rounded-full text-white ${DOT[h.tone]}`}>
            <Icon name="check" size={11} strokeWidth={3} />
          </span>
          <div className="min-w-0 text-[13.5px]">
            <p>
              <b>{h.label}</b> <span className="text-(--muted)">{formatDateTime(h.at)}</span>
            </p>
            {h.note && <p className="text-(--muted)">{h.note}</p>}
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
  meta?: string;
}) {
  return (
    <div className="rounded-(--r-sm) border border-[#EFC3BF] bg-(--red-soft) px-4 py-3 text-[14px]">
      <p className="flex items-center gap-2 font-bold text-(--red)">
        <Icon name="x" size={15} />
        {title}: {reason}
      </p>
      {message && <p className="mt-1 text-(--neutral-ink)">{message}</p>}
      {meta && <p className="mt-1 text-[12.5px] text-(--muted)">{meta}</p>}
    </div>
  );
}
