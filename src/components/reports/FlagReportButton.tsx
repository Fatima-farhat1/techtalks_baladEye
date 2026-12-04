"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Flag } from "lucide-react";
import { Button, ErrorMessage, Modal, Notice, Select, Textarea } from "@/components/ui";
import { flagReport } from "@/lib/api/support";
import { fetchCurrentUser } from "@/lib/session";
import { FLAG_REASONS } from "@/lib/validation/support";

/** "Report this" on a public report: signed-in users flag it for the moderators, once. */
export function FlagReportButton({ reportId }: { reportId: string }) {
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

  if (sent) return <Notice title="Thank you. A moderator will look at it." />;
  if (!signedIn) {
    return (
      <p className="text-[13px] text-[color:var(--muted)]">
        Something wrong with this report? <Link href="/login" className="font-semibold text-link hover:underline">Log in</Link> to report it.
      </p>
    );
  }
  return (
    <>
      <button
        type="button" onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[color:var(--muted)] hover:text-[color:var(--ink)]"
      >
        <Flag className="size-3.5" aria-hidden /> Report this
      </button>
      <Modal
        open={open} onClose={() => setOpen(false)} size="sm"
        title="Report this report" description="Tell the moderators what is wrong. They will review it."
        footer={<><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button variant="secondary" loading={sending} onClick={send}>Send</Button></>}
      >
        <div className="space-y-4">
          {error && <ErrorMessage title="We couldn't send it." message={error} />}
          <Select label="What is wrong?" value={reason} onChange={(e) => setReason(e.target.value)}>
            <option value="">Choose one</option>
            {FLAG_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
          </Select>
          <Textarea
            label="Details (optional)" rows={3} maxLength={500} value={details}
            onChange={(e) => setDetails(e.target.value)} counter={{ current: details.length, max: 500 }}
          />
        </div>
      </Modal>
    </>
  );
}
