import type { Report, ReportStatus } from "@/types";
import { apiFetch, USE_MOCKS, wait } from "./client";
import { byNewest, find, store } from "./reports";

/**
 * API CONTRACT (to confirm with backend):
 *   GET   /municipality/reports            -> Report[]            (assigned to the municipality)
 *   PATCH /reports/:id/status              { status, note? }      -> Report
 *   POST  /reports/:id/repair-evidence     multipart: photo, comment? -> Report
 * Submitting repair evidence sets the report status to "waiting_confirmation". A BaladEye admin then confirms it is fixed
 * (-> "resolved") or rejects the evidence (-> back to "in_progress"). This is not an official municipal verification.
 */

export async function getAssignedReports(): Promise<Report[]> {
  if (!USE_MOCKS) return apiFetch("/municipality/reports");
  await wait();
  return store.filter((r) => r.assignedToMunicipality).sort(byNewest);
}

export async function updateProgress(id: string, status: ReportStatus, note?: string): Promise<Report> {
  if (!USE_MOCKS) return apiFetch(`/reports/${id}/status`, { method: "PATCH", json: { status, note } });
  await wait(700);
  const report = find(id);
  report.status = status;
  report.statusNote = note;
  report.history = [...report.history, { status, date: new Date().toISOString(), comment: note }];
  return { ...report };
}

export async function submitRepairEvidence(id: string, input: { photo: File; comment?: string }): Promise<Report> {
  if (!USE_MOCKS) {
    const body = new FormData();
    body.append("photo", input.photo);
    if (input.comment) body.append("comment", input.comment);
    return apiFetch(`/reports/${id}/repair-evidence`, { body });
  }
  await wait(900);
  const report = find(id);
  report.repairEvidence = {
    status: "pending", photoUrl: URL.createObjectURL(input.photo), comment: input.comment, submittedAt: new Date().toISOString(),
  };
  // Sending evidence moves the report to "Waiting Confirmation": an admin must confirm it is fixed.
  report.status = "waiting_confirmation";
  report.statusNote = "Evidence sent, waiting for admin confirmation";
  report.history = [...report.history, { status: "waiting_confirmation", date: new Date().toISOString(), comment: "Repair evidence submitted" }];
  return { ...report };
}
