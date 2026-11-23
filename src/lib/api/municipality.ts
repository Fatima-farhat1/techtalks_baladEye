import type { Report, ReportStatus } from "@/types";
import { apiFetch, USE_MOCKS, wait } from "./client";
import { byNewest, find, store } from "./reports";

/**
 * API CONTRACT (to confirm with backend):
 *   GET   /municipality/reports            -> Report[]            (assigned to the municipality)
 *   PATCH /reports/:id/status              { status, note? }      -> Report
 *   POST  /reports/:id/repair-evidence     multipart: photo, comment? -> Report
 * Repair evidence is verified by a BaladEye moderator, not officially by the municipality.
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
  return { ...report };
}
