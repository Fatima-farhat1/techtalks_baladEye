import type { IssueCategory, Report } from "@/types";
import { MOCK_REPORTS } from "@/lib/mock/reports";
import { ApiError, apiFetch } from "./client";

/**
 * Served by this app (src/app/api):
 *   GET   /reports/mine                    -> Report[]            (resident's own reports)
 *   GET   /reports/:id                     -> Report
 *   GET   /public/reports                  -> Report[]            (approved, in progress, waiting confirmation, resolved only)
 *   GET   /public/reports/:id              -> Report              (404 if not public)
 *   POST  /reports            multipart: category, description, latitude, longitude, address, photo -> Report
 */

// In-memory sample data, used only by the municipality screens until TB-77.
export const store: Report[] = MOCK_REPORTS.map((r) => ({ ...r, history: [...r.history] }));
export const byNewest = (a: Report, b: Report) => +new Date(b.submittedAt) - +new Date(a.submittedAt);
export const find = (id: string) => {
  const report = store.find((r) => r.id === id);
  if (!report) throw new ApiError("We couldn't find this report.", 404);
  return report;
};

export function getMyReports(): Promise<Report[]> {
  return apiFetch("/reports/mine");
}

export function getReport(id: string): Promise<Report> {
  return apiFetch(`/reports/${encodeURIComponent(id)}`);
}

/** Public map and list: never returns pending, under review or rejected reports. */
export function getPublicReports(): Promise<Report[]> {
  return apiFetch("/public/reports");
}

export function getPublicReport(id: string): Promise<Report> {
  return apiFetch(`/public/reports/${encodeURIComponent(id)}`);
}

export interface CreateReportInput {
  category: IssueCategory;
  description: string;
  latitude: number;
  longitude: number;
  address: string;
  photo: File;
}

export function createReport(input: CreateReportInput): Promise<Report> {
  const body = new FormData();
  Object.entries(input).forEach(([k, v]) => body.append(k, v instanceof File ? v : String(v)));
  return apiFetch("/reports", { body });
}
