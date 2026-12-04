"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Flag } from "lucide-react";
import { Button, ErrorMessage, Modal, Notice, Select, Textarea } from "@/components/ui";
import { flagReport } from "@/lib/api/support";
import { fetchCurrentUser } from "@/lib/session";
import { FLAG_REASONS } from "@/lib/validation/support";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { T, Trans } from "@/lib/i18n/T";

/** "Report this" on a public report: signed-in users flag it for the moderators, once. */
export function FlagReportButton({ reportId }: { reportId: string }) {
  const { t } = useLanguage();
  const [signedIn, setSignedIn] = useState(false);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => { fetchCurrentUser().then((u) => setSignedIn(u !== null)); }, []);

  async function send() {
    if (!reason) { setError("Choose a reason."); return; }
    setSending(true); setError(null);
    try {
      await flagReport(reportId, { reason, details: details.trim() });
      setSent(true);
      setOpen(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Please try again.");
    } finally {
      setSending(false);
    }
  }

  if (sent) return <Notice title={t("Thank you. A moderator will look at it.")} />;
  if (!signedIn) {
    return (
      <p className="text-[13px] text-[color:var(--muted)]">
        <Trans text="Something wrong with this report? {login} to report it." parts={{ login: <Link href="/login" className="font-semibold text-link hover:underline">{t("Log in")}</Link> }} />
      </p>
    );
  }
  return (
    <>
      <button
        type="button" onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[color:var(--muted)] hover:text-[color:var(--ink)]"
      >
        <Flag className="size-3.5" aria-hidden /> <T>{"Report this"}</T>
      </button>
      <Modal
        open={open} onClose={() => setOpen(false)} size="sm"
        title={t("Report this report")} description={t("Tell the moderators what is wrong. They will review it.")}
        footer={<><Button variant="outline" onClick={() => setOpen(false)}><T>{"Cancel"}</T></Button><Button variant="secondary" loading={sending} onClick={send}><T>{"Send"}</T></Button></>}
      >
        <div className="space-y-4">
          {error && <ErrorMessage title={t("We couldn't send it.")} message={error} />}
          <Select label={t("What is wrong?")} value={reason} onChange={(e) => setReason(e.target.value)}>
            <option value=""><T>{"Choose one"}</T></option>
            {FLAG_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
          </Select>
          <Textarea
            label={t("Details (optional)")} rows={3} maxLength={500} value={details}
            onChange={(e) => setDetails(e.target.value)} counter={{ current: details.length, max: 500 }}
          />
        </div>
      </Modal>
    </>
  );
}
