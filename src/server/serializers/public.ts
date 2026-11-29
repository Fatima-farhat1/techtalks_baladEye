/** What anyone may see: no reporter, history, rejection, assignment or evidence. */
import type { Report } from "@/types";
import type { ReportDoc } from "../models/report";
import { toResidentReport } from "./resident";

export function toPublicApiReport(report: ReportDoc): Report {
  const full = toResidentReport(report);
  // An explicit allow-list, so new private fields can never leak by accident.
  return {
    id: full.id,
    code: full.code,
    category: full.category,
    title: full.title,
    description: full.description,
    address: full.address,
    latitude: full.latitude,
    longitude: full.longitude,
    photoUrl: full.photoUrl,
    status: full.status,
    submittedAt: full.submittedAt,
    history: [],
  };
}
