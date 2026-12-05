import type { EvidenceStatus } from "../types";
import { T } from "@/lib/i18n/T";

const EV_PILL: Record<EvidenceStatus, { label: string; cls: string }> = {
  pending: { label: "Waiting for review", cls: "bg-[color:var(--terra-soft)] text-[color:var(--terra-ink)]" },
  approved: { label: "Evidence approved", cls: "bg-[color:var(--green-soft)] text-[color:var(--green-ink)]" },
  rejected: { label: "Evidence rejected", cls: "bg-[color:var(--red-soft)] text-[color:var(--red)]" },
};

export function EvidencePill({ status }: { status: EvidenceStatus }) {
  const m = EV_PILL[status];
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-[12.5px] font-semibold ${m.cls}`}><T>{m.label}</T></span>;
}
