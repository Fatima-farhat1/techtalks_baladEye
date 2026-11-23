import type { IssueCategory, Report } from "@/types";
import { MOCK_REPORTS } from "@/lib/mock/reports";
import { ApiError, apiFetch, USE_MOCKS, wait } from "./client";

/**
 * API CONTRACT (to confirm with backend):
 *   GET   /reports/mine                    -> Report[]            (resident's own reports)
 *   GET   /reports/:id                     -> Report
 *   POST  /reports            multipart: category, description, latitude, longitude, address, photo -> Report
 */

// In-memory store for mock mode (resets on reload).
export const store: Report[] = MOCK_REPORTS.map((r) => ({ ...r, history: [...r.history] }));
export const byNewest = (a: Report, b: Report) => +new Date(b.submittedAt) - +new Date(a.submittedAt);
export const find = (id: string) => {
  const report = store.find((r) => r.id === id);
  if (!report) throw new ApiError("We couldn't find this report.", 404);
  return report;
};

export async function getMyReports(): Promise<Report[]> {
  if (!USE_MOCKS) return apiFetch("/reports/mine");
  await wait();
  return [...store].sort(byNewest);
}

export async function getReport(id: string): Promise<Report> {
  if (!USE_MOCKS) return apiFetch(`/reports/${id}`);
  await wait(300);
  return { ...find(id) };
}

export interface CreateReportInput {
  category: IssueCategory;
  description: string;
  latitude: number;
  longitude: number;
  address: string;
  photo: File;
}

export async function createReport(input: CreateReportInput): Promise<Report> {
  if (!USE_MOCKS) {
    const body = new FormData();
    Object.entries(input).forEach(([k, v]) => body.append(k, v instanceof File ? v : String(v)));
    return apiFetch("/reports", { body });
  }
  await wait(900);
  const n = 1484 + store.filter((r) => Number(r.id) >= 1484).length;
  const now = new Date().toISOString();
  const report: Report = {
    id: String(n), code: `BE-${n}`, category: input.category,
    title: input.description.split(/[.\n]/)[0].slice(0, 70).trim(),
    description: input.description, address: input.address, latitude: input.latitude, longitude: input.longitude,
    photoUrl: URL.createObjectURL(input.photo), status: "pending", submittedAt: now,
    statusNote: "Waiting for moderator review", history: [{ status: "pending", date: now, comment: "Submitted" }],
  };
  store.unshift(report);
  return { ...report };
}
