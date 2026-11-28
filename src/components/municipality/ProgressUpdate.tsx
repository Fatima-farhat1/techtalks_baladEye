"use client";

import { useState } from "react";
import { Button, Card, CardTitle, ErrorMessage, Modal, Notice, StatusBadge, Textarea } from "@/components/ui";
import { updateProgress } from "@/lib/api/municipality";
import type { Report } from "@/types";

const COPY: Partial<Record<Report["status"], string>> = {
  approved: "This report is approved and public. Mark it as In Progress when work begins.",
  in_progress: "Repair is in progress. When the work is done, submit after-repair evidence below.",
  waiting_confirmation: "Repair evidence was sent. A BaladEye admin needs to confirm the repair before the report is marked Resolved.",
  resolved: "This report is resolved.",
};

export function ProgressUpdate({ report, onUpdated }: { report: Report; onUpdated: (r: Report) => void }) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function confirm() {
    setLoading(true); setError(null);
    try {
      const updated = await updateProgress(report.id, "in_progress", note.trim() || undefined);
      onUpdated(updated);
      setOpen(false); setNote("");
      setSuccess("Status updated to In Progress. The resident will see the change.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <CardTitle>Repair progress</CardTitle>
        <div className="flex items-center gap-2 text-sm text-muted">Current status <StatusBadge status={report.status} /></div>
      </div>
      <p className="mt-3 text-sm font-normal text-muted">{COPY[report.status] ?? "Progress can be updated once the report is approved."}</p>
      {success && <Notice className="mt-4" title={success} />}
      {report.status === "approved" && (
        <Button className="mt-4" variant="secondary" onClick={() => { setError(null); setOpen(true); }}>Mark as In Progress</Button>
      )}

      <Modal
        open={open} onClose={() => !loading && setOpen(false)} size="sm" title="Mark as In Progress?"
        description="The status changes to In Progress and is shown to the resident and on the public map."
        footer={<><Button variant="outline" disabled={loading} onClick={() => setOpen(false)}>Cancel</Button><Button variant="secondary" loading={loading} onClick={confirm}>Confirm</Button></>}
      >
        <Textarea label="Note (optional)" rows={3} maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Crew scheduled for Thursday" counter={{ current: note.length, max: 200 }} />
        {error && <ErrorMessage className="mt-3" title="We couldn't update the status." message={error} />}
      </Modal>
    </Card>
  );
}
