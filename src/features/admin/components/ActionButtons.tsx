"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Icon } from "@/features/reports/components/Icon";
import {
  approveEvidenceAction,
  approveReportAction,
  deleteReportAction,
  rejectEvidenceAction,
  rejectReportAction,
} from "../actions";
import { EVIDENCE_REJECTION_REASONS, REPORT_REJECTION_REASONS, type ActionResult } from "../types";
import { Modal } from "./Modal";
import { useToast } from "./Toast";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { T, Tx } from "@/lib/i18n/T";

/* ------------------------------------------------------------------ */
/* Shared bits                                                          */
/* ------------------------------------------------------------------ */

export const btn = {
  primary:
    "inline-flex items-center justify-center gap-1.5 rounded-[var(--r-sm)] bg-[color:var(--brand)] px-4 py-2 text-[14px] font-semibold text-[color:var(--on-brand)] hover:bg-[#1c3358] disabled:cursor-not-allowed disabled:opacity-60",
  approve:
    "inline-flex items-center justify-center gap-1.5 rounded-[var(--r-sm)] bg-[color:var(--green)] px-4 py-2 text-[14px] font-semibold text-white hover:bg-[#186a3c] disabled:cursor-not-allowed disabled:opacity-60",
  reject:
    "inline-flex items-center justify-center gap-1.5 rounded-[var(--r-sm)] border border-[#EFC3BF] bg-[color:var(--surface)] px-4 py-2 text-[14px] font-semibold text-[color:var(--red)] hover:bg-[color:var(--red-soft)] disabled:cursor-not-allowed disabled:opacity-60",
  rejectSolid:
    "inline-flex items-center justify-center gap-1.5 rounded-[var(--r-sm)] bg-[color:var(--red)] px-4 py-2 text-[14px] font-semibold text-white hover:bg-[#a52d24] disabled:cursor-not-allowed disabled:opacity-60",
  outline:
    "inline-flex items-center justify-center gap-1.5 rounded-[var(--r-sm)] border border-[color:var(--line)] bg-[color:var(--surface)] px-4 py-2 text-[14px] font-semibold text-[color:var(--ink)] hover:border-[color:var(--ink)] disabled:cursor-not-allowed disabled:opacity-60",
  cta: "inline-flex items-center justify-center gap-1.5 rounded-[var(--r-sm)] bg-[color:var(--terra)] px-4 py-2 text-[14px] font-semibold text-white hover:bg-[#c94d22] disabled:cursor-not-allowed disabled:opacity-60",
};

function Spinner() {
  return (
    <span
      aria-hidden="true"
      className="size-3.5 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none"
    />
  );
}

/**
 * Runs a server action with loading / success / error handling:
 * success -> toast + `onSuccess`, error -> returned so the dialog can show it
 * inline AND (when no dialog is open) a toast.
 */
function useAdminAction() {
  const toast = useToast();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function run(fn: () => Promise<ActionResult>, onSuccess?: () => void, toastErrors = false) {
    setError(null);
    start(async () => {
      const r = await fn();
      if (r.ok) {
        toast("success", r.message);
        onSuccess?.();
      } else {
        setError(r.error);
        if (toastErrors) toast("error", r.error);
      }
    });
  }
  return { pending, error, setError, run };
}

const Err = ({ text }: { text: string | null }) =>
  text ? (
    <p role="alert" className="mt-3 flex items-start gap-2 rounded-[var(--r-sm)] bg-[color:var(--red-soft)] px-3 py-2 text-[13.5px] font-medium text-[color:var(--red)]">
      <Icon name="alert" size={16} className="mt-0.5 shrink-0" />
      <Tx>{text}</Tx>
    </p>
  ) : null;

const field =
  "w-full rounded-[var(--r-sm)] border bg-[color:var(--surface)] px-3 py-2.5 text-[14.5px] outline-0 focus:border-[color:var(--info)] focus:shadow-[0_0_0_3px_rgba(29,95,209,.15)]";

/* ------------------------------------------------------------------ */
/* Reject dialog (reason is required)                                    */
/* ------------------------------------------------------------------ */

function RejectDialog({
  open,
  onClose,
  title,
  description,
  reasons,
  messageLabel,
  messagePlaceholder,
  confirmLabel,
  submit,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description: string;
  reasons: readonly string[];
  messageLabel: string;
  messagePlaceholder: string;
  confirmLabel: string;
  submit: (reason: string, message: string) => Promise<ActionResult>;
}) {
  const { t } = useLanguage();
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState("");
  const [touched, setTouched] = useState(false);
  const { pending, error, setError, run } = useAdminAction();

  const reasonMissing = touched && !reason;
  const needsMessage = reason === "Other";
  const messageMissing = touched && needsMessage && !message.trim();

  function reset() {
    setReason("");
    setMessage("");
    setTouched(false);
    setError(null);
  }
  function close() {
    reset();
    onClose();
  }
  function confirm() {
    setTouched(true);
    if (!reason || (needsMessage && !message.trim())) return;
    run(() => submit(reason, message), close);
  }

  return (
    <Modal open={open} onClose={close} title={title} description={description} busy={pending}>
      <label className="block text-[13.5px] font-semibold" htmlFor="reject-reason">
        {t("Rejection reason")} <span className="text-[color:var(--red)]">*</span>
      </label>
      <select
        id="reject-reason"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        aria-invalid={reasonMissing}
        aria-describedby={reasonMissing ? "reject-reason-err" : undefined}
        className={`${field} mt-1.5 ${reasonMissing ? "border-[color:var(--red)]" : "border-[color:var(--line)]"}`}
      >
        <option value=""><T>{"Choose a reason"}</T></option>
        {reasons.map((r) => (
          <option key={r}>{r}</option>
        ))}
      </select>
      {reasonMissing && (
        <p id="reject-reason-err" className="mt-1 text-[13px] font-medium text-[color:var(--red)]">
          <T>{"Choose a rejection reason."}</T>
        </p>
      )}

      <label className="mt-4 block text-[13.5px] font-semibold" htmlFor="reject-message">
        {messageLabel}
        {needsMessage && <span className="text-[color:var(--red)]"> *</span>}
      </label>
      <textarea
        id="reject-message"
        rows={3}
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        placeholder={messagePlaceholder}
        aria-invalid={messageMissing}
        className={`${field} mt-1.5 resize-y ${messageMissing ? "border-[color:var(--red)]" : "border-[color:var(--line)]"}`}
      />
      {messageMissing && (
        <p className="mt-1 text-[13px] font-medium text-[color:var(--red)]"><T>{"Explain the reason when you choose \"Other\"."}</T></p>
      )}

      <Err text={error} />

      <div className="mt-5 flex justify-end gap-2.5">
        <button type="button" onClick={close} disabled={pending} className={btn.outline}>
          <T>{"Cancel"}</T>
        </button>
        <button type="button" onClick={confirm} disabled={pending} className={btn.rejectSolid}>
          {pending ? <Spinner /> : <Icon name="x" size={15} />}
          {pending ? t("Rejecting…") : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Confirm dialog                                                        */
/* ------------------------------------------------------------------ */

export function ConfirmDialog({
  open,
  onClose,
  title,
  description,
  confirmLabel,
  pendingLabel,
  submit,
  tone = "approve",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description: string;
  confirmLabel: string;
  pendingLabel: string;
  submit: () => Promise<ActionResult>;
  tone?: "approve" | "reject";
}) {
  const { pending, error, setError, run } = useAdminAction();
  function close() {
    setError(null);
    onClose();
  }
  return (
    <Modal open={open} onClose={close} title={title} description={description} busy={pending}>
      <Err text={error} />
      <div className="mt-5 flex justify-end gap-2.5">
        <button type="button" onClick={close} disabled={pending} className={btn.outline}>
          <T>{"Cancel"}</T>
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => run(submit, close)}
          className={tone === "approve" ? btn.approve : btn.rejectSolid}
        >
          {pending ? <Spinner /> : <Icon name="check" size={15} />}
          {pending ? pendingLabel : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Approve / Reject a NEW report (TB-33, TB-36)                          */
/* ------------------------------------------------------------------ */

export function ReportDecisionButtons({
  reportId,
  reportTitle,
  size = "md",
  showDetails = false,
  own = false,
}: {
  reportId: string;
  reportTitle: string;
  size?: "sm" | "md";
  showDetails?: boolean;
  /** The signed-in admin filed this report: they can't validate it (the server refuses too). */
  own?: boolean;
}) {
  const { t } = useLanguage();
  const [dialog, setDialog] = useState<null | "approve" | "reject">(null);
  const pad = size === "sm" ? "!px-3 !py-1.5 !text-[13px]" : "";
  return (
    <>
      <div className="flex flex-wrap gap-2">
        {showDetails && (
          <Link href={`/admin/reviews/${reportId}`} className={`${btn.primary} ${pad}`}>
            <T>{"Open details"}</T>
          </Link>
        )}
        {own ? (
          <p className="self-center text-[13px] font-medium text-[color:var(--muted)]">
            <T>{"You filed this report, so another admin must review it."}</T>
          </p>
        ) : (
          <>
            <button type="button" onClick={() => setDialog("approve")} className={`${btn.approve} ${pad}`}>
              <Icon name="check" size={15} />
              <T>{"Approve"}</T>
            </button>
            <button type="button" onClick={() => setDialog("reject")} className={`${btn.reject} ${pad}`}>
              <Icon name="x" size={15} />
              <T>{"Reject"}</T>
            </button>
          </>
        )}
      </div>

      <ConfirmDialog
        open={dialog === "approve"}
        onClose={() => setDialog(null)}
        title={t("Approve this report?")}
        description={`“${reportTitle}” will be published on the public map.`}
        confirmLabel={t("Approve report")}
        pendingLabel="Approving…"
        submit={() => approveReportAction(reportId)}
      />
      <RejectDialog
        open={dialog === "reject"}
        onClose={() => setDialog(null)}
        title={t("Reject this report")}
        description={`“${reportTitle}” will not be published. The reporter will see the reason.`}
        reasons={REPORT_REJECTION_REASONS}
        messageLabel="Message to reporter"
        messagePlaceholder="Optional. Explain what is wrong so they can submit a better report."
        confirmLabel={t("Confirm rejection")}
        submit={(reason, message) => rejectReportAction(reportId, reason, message)}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Approve / Reject repair EVIDENCE (TB-35, TB-36)                       */
/* ------------------------------------------------------------------ */

export function EvidenceDecisionButtons({
  reportId,
  reportTitle,
  own = false,
}: {
  reportId: string;
  reportTitle: string;
  /** The signed-in admin filed this report: they can't verify its evidence. */
  own?: boolean;
}) {
  const { t } = useLanguage();
  const [dialog, setDialog] = useState<null | "approve" | "reject">(null);
  return (
    <>
      <div className="flex flex-wrap gap-2.5">
        {own ? (
          <p className="text-[13px] font-medium text-[color:var(--muted)]">
            <T>{"You filed this report, so another admin must review it."}</T>
          </p>
        ) : (
          <>
            <button type="button" onClick={() => setDialog("approve")} className={btn.approve}>
              <Icon name="check" size={15} />
              <T>{"Approve Evidence"}</T>
            </button>
            <button type="button" onClick={() => setDialog("reject")} className={btn.reject}>
              <Icon name="x" size={15} />
              <T>{"Reject Evidence"}</T>
            </button>
          </>
        )}
      </div>
      <ConfirmDialog
        open={dialog === "approve"}
        onClose={() => setDialog(null)}
        title={t("Approve repair evidence?")}
        description={`Approving marks “${reportTitle}” as Resolved and opens it for repair ratings.`}
        confirmLabel={t("Approve Evidence")}
        pendingLabel="Approving…"
        submit={() => approveEvidenceAction(reportId)}
      />
      <RejectDialog
        open={dialog === "reject"}
        onClose={() => setDialog(null)}
        title={t("Reject repair evidence")}
        description={t("The report stays In Progress and the municipality will see the reason.")}
        reasons={EVIDENCE_REJECTION_REASONS}
        messageLabel="Message to the municipality"
        messagePlaceholder="Explain what is missing, e.g. “the photo doesn’t show the full lane”."
        confirmLabel={t("Confirm rejection")}
        submit={(reason, message) => rejectEvidenceAction(reportId, reason, message)}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Delete a report for good                                              */
/* ------------------------------------------------------------------ */

export function DeleteReportButton({ reportId, reportTitle }: { reportId: string; reportTitle: string }) {
  const { t } = useLanguage();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={btn.reject}>
        <Icon name="x" size={15} />
        <T>{"Delete report"}</T>
      </button>
      <ConfirmDialog
        open={open}
        onClose={() => setOpen(false)}
        tone="reject"
        title={t("Delete this report?")}
        description={t("“{title}” and its photos, flags and notifications are removed for good. This can't be undone.").replace("{title}", reportTitle)}
        confirmLabel={t("Delete report")}
        pendingLabel={t("Deleting…")}
        submit={async () => {
          const r = await deleteReportAction(reportId);
          if (r.ok) router.replace("/admin/reviews");
          return r;
        }}
      />
    </>
  );
}
