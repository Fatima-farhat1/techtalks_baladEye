/**
 * Adds the starter reports (reports-data.ts), each with its own photo, to the database in
 * MONGODB_URI, filed by real accounts. Used by scripts/add-reports.ts and by the demo seed.
 * Must not import next/*.
 */
import type { ReportRecord } from "@/features/reports/types";
import { dbConnect } from "../db";
import { nextReportCode } from "../domain/codes";
import { historyEntry, type HistoryItem } from "../domain/history";
import { findMunicipality, MUNICIPALITIES } from "../domain/municipalities";
import { ReportModel } from "../models/report";
import { UserModel } from "../models/user";
import { backfillNotifications } from "../services/notifications";
import { savePhoto } from "../storage/photos";
import { DEMO_EVIDENCE } from "./admin-data";
import { reportPhotoData } from "./report-photos";
import { DEMO_REPORTS } from "./reports-data";

export interface Reporter {
  id: string;
  name: string;
  phone?: string;
}

const SYSTEM = { id: "seed", name: "Admin", role: "admin" };

function history(r: ReportRecord, reporter: Reporter, municipalityName: string): HistoryItem[] {
  const day = r.submittedAt.slice(0, 10);
  const at = (time: string) => new Date(`${day}T${time}:00+02:00`);
  const items = [historyEntry("submitted", "pending", { at: at("09:00"), by: { id: reporter.id, name: reporter.name } })];
  if (r.status === "pending" || r.status === "under_review") return items;
  if (r.status === "rejected") {
    return [...items, historyEntry("rejected", "rejected", { at: at("11:30"), note: "Duplicate report", by: SYSTEM })];
  }
  items.push(historyEntry("approved", "approved", { at: at("13:02"), note: "Published on the public map", by: SYSTEM }));
  if (r.status === "approved") return items;
  items.push(historyEntry("assigned", "in_progress", { at: at("15:40"), note: `Assigned to ${municipalityName}`, by: SYSTEM }));
  if (r.status === "resolved") {
    items.push(historyEntry("resolved", "resolved", { at: at("17:15"), note: "Completion evidence approved", by: SYSTEM }));
  }
  return items;
}

/** Stores the photo for a report (`r-1001`) or its evidence (`ev-r-1001`); undefined if none. */
async function uploadPhoto(key: string, category: ReportRecord["category"]) {
  const data = await reportPhotoData(key, category);
  return data ? savePhoto(data, "image/jpeg") : undefined;
}

/** Creates one starter report with its photo, history, assignment and repair evidence. */
export async function insertReport(r: ReportRecord, reporter: Reporter) {
  const municipality = MUNICIPALITIES.find((m) => m.cities.includes(r.city)) ?? findMunicipality("m-mopwt")!;
  const assigned = r.status === "in_progress" || r.status === "resolved";
  const evidence = DEMO_EVIDENCE.find((e) => e.reportId === r.id);

  const report = await ReportModel.create({
    code: await nextReportCode(),
    reporter,
    category: r.category,
    title: r.title,
    description: r.description,
    address: r.locationName,
    city: r.city,
    latitude: r.latitude,
    longitude: r.longitude,
    photoFileId: await uploadPhoto(r.id, r.category),
    status: r.status,
    submittedAt: new Date(r.submittedAt),
    history: history(r, reporter, municipality.name),
    assignment: assigned ? { municipalityId: municipality.id, at: new Date(r.submittedAt), by: SYSTEM } : undefined,
    rejection:
      r.status === "rejected"
        ? {
            reason: "Duplicate report",
            message: "This issue was already reported. Please follow the original report for updates.",
            at: new Date(r.submittedAt),
            by: SYSTEM,
          }
        : undefined,
    evidence: evidence
      ? {
          status: evidence.status,
          // Evidence needs a photo: offline, a generic one stands in.
          photoFileId: (await uploadPhoto(`ev-${r.id}`, r.category)) ?? (await uploadPhoto("", "streetlight"))!,
          comment: evidence.comment,
          submittedAt: new Date(evidence.submittedAt),
          submittedBy: { id: municipality.id, name: evidence.submittedBy },
          distanceFromPinM: evidence.distanceFromPinM,
          decision: evidence.decision ? { ...evidence.decision, at: new Date(evidence.decision.at), by: SYSTEM } : undefined,
        }
      : undefined,
  });
  return report;
}

/** Oldest first, so report codes follow the submission dates. */
export const STARTER_REPORTS = [...DEMO_REPORTS].sort((a, b) => a.submittedAt.localeCompare(b.submittedAt));

/**
 * Adds the starter reports to the database, shared in turn among real reporter accounts: the
 * residents with the given emails, or else every resident outside the demo (.test) accounts.
 * A report whose title is already in the database is skipped, so running it again adds nothing.
 */
export async function addReports(options: { reporters?: string[] } = {}) {
  await dbConnect();
  const emails = options.reporters?.map((e) => e.trim().toLowerCase());
  const users = await UserModel.find(
    emails ? { email: { $in: emails } } : { role: "resident", email: { $not: /@baladeye\.test$/ } },
  ).sort({ createdAt: 1 });
  if (emails) {
    const missing = emails.filter((e) => !users.some((u) => u.email === e));
    if (missing.length) throw new Error(`No account with this email: ${missing.join(", ")}`);
  }
  if (!users.length) {
    throw new Error("No resident accounts found. Sign up as a resident first, or name the reporters: --reporter you@gmail.com");
  }
  const reporters: Reporter[] = users.map((u) => ({ id: u.id, name: u.fullName || u.username || u.email }));

  const existing = new Set<string>((await ReportModel.find({}, { title: 1 }).lean()).map((r) => r.title ?? ""));
  const added: string[] = [];
  for (const r of STARTER_REPORTS) {
    if (existing.has(r.title ?? "")) continue;
    const reporter = reporters[added.length % reporters.length]!;
    const report = await insertReport(r, reporter);
    await backfillNotifications(report.toObject());
    added.push(`${report.code} ${r.category}: ${r.title} (${reporter.name})`);
  }
  return { added, skipped: STARTER_REPORTS.length - added.length };
}
