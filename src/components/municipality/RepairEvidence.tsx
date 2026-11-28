"use client";

import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Card, CardTitle, ErrorMessage, Notice, Textarea } from "@/components/ui";
import { PhotoUpload } from "@/components/reports/PhotoUpload";
import { submitRepairEvidence } from "@/lib/api/municipality";
import { formatDate } from "@/lib/format";
import { evidenceSchema, type EvidenceValues } from "@/lib/validation/evidence";
import type { Report } from "@/types";

function EvidenceForm({ report, resubmit, onUpdated }: { report: Report; resubmit?: boolean; onUpdated: (r: Report) => void }) {
  const [serverError, setServerError] = useState<string | null>(null);
  const { control, register, handleSubmit, watch, formState: { errors, isSubmitting } } = useForm<EvidenceValues>({
    resolver: zodResolver(evidenceSchema), defaultValues: { photo: null, comment: "" },
  });
  const comment = watch("comment") ?? "";

  async function onSubmit(v: EvidenceValues) {
    setServerError(null);
    try {
      onUpdated(await submitRepairEvidence(report.id, { photo: v.photo!, comment: v.comment || undefined }));
    } catch (e) {
      setServerError(e instanceof Error ? e.message : "Please try again.");
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-4 space-y-5">
      {serverError && <ErrorMessage title="We couldn't submit the evidence." message={serverError} />}
      <div>
        <p className="mb-2 text-sm font-semibold">After-repair photo</p>
        <Controller control={control} name="photo" render={({ field }) => (
          <PhotoUpload label="After-repair photo" value={field.value} onChange={field.onChange} error={errors.photo?.message} />
        )} />
      </div>
      <Textarea label="Repair comment (optional)" rows={3} maxLength={300} placeholder="What was done?" counter={{ current: comment.length, max: 300 }} error={errors.comment?.message} {...register("comment")} />
      <Button type="submit" variant="secondary" loading={isSubmitting}>{isSubmitting ? "Submitting…" : resubmit ? "Resubmit evidence" : "Submit evidence"}</Button>
    </form>
  );
}

/** After-repair evidence + its verification result. Verified by a BaladEye moderator, not officially by the municipality. */
export function RepairEvidence({ report, onUpdated }: { report: Report; onUpdated: (r: Report) => void }) {
  const evidence = report.repairEvidence;
  const canSubmit = report.status === "in_progress";

  return (
    <Card>
      <CardTitle>After-repair evidence</CardTitle>

      {!evidence && !canSubmit && (
        <p className="mt-3 text-sm font-normal text-muted">
          {report.status === "approved" ? "Mark the report as In Progress first. You can submit evidence when the repair is done." : "Evidence is not needed for this report."}
        </p>
      )}
      {!evidence && canSubmit && (
        <>
          <p className="mt-3 text-sm font-normal text-muted">Upload a clear photo of the finished repair. A BaladEye admin will compare it with the original photo and confirm the repair.</p>
          <EvidenceForm report={report} onUpdated={onUpdated} />
        </>
      )}

      {evidence?.status === "pending" && (
        <Notice variant="info" className="mt-4" title="Waiting for admin confirmation"
          message={`Submitted ${formatDate(evidence.submittedAt)}. A BaladEye admin will compare the before and after photos and confirm the repair is fixed. This is not an official municipal verification.`} />
      )}
      {evidence?.status === "approved" && (
        <Notice className="mt-4" title="Repair confirmed" message="A BaladEye admin confirmed the repair and the report is marked Resolved." />
      )}
      {evidence?.status === "rejected" && (
        <>
          <ErrorMessage className="mt-4" title="Repair evidence rejected" message={evidence.feedback ?? "The moderator didn't give a reason. Submit a new photo."} />
          <p className="mt-4 text-sm font-semibold">Submit new evidence</p>
          <EvidenceForm report={report} resubmit onUpdated={onUpdated} />
        </>
      )}

      {evidence && evidence.status !== "rejected" && (evidence.photoUrl || evidence.comment) && (
        <div className="mt-4 flex flex-col gap-4 sm:flex-row">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {evidence.photoUrl && <img src={evidence.photoUrl} alt="After-repair evidence" className="h-36 w-full rounded-xl object-cover sm:w-52" />}
          {evidence.comment && <p className="text-sm font-normal text-muted">{evidence.comment}</p>}
        </div>
      )}
    </Card>
  );
}
