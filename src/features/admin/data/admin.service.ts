import { getRecordStore } from "@/features/reports/data/store";
import type { ReportStatus } from "@/features/reports/types";
import type {
  ActionResult,
  AdminReport,
  HistoryEntry,
  Municipality,
  ReportFlag,
} from "../types";
import { MUNICIPALITIES, getAdminStore, mockLatency } from "./mock-admin";

/**
 * Admin data + actions. SERVER-SIDE ONLY (never import from a "use client" file).
 *
 * THIS FILE IS THE BACKEND SEAM (TB-38). Each exported function maps 1:1 to an
 * endpoint listed in docs/admin-api-contract.md. Right now they read/write the
 * in-memory mock store. To connect the real API, replace only the BODY of each
 * function with a fetch() to the backend and keep the signatures and the
 * ActionResult return type, so no UI code has to change.
 *
 * Every mutation re-checks the current status ("stale" check), so two admins
 * acting on the same report get a clear error instead of a silent overwrite.
 */

const ACTOR = "Admin";

function build(id: string): AdminReport | null {
  const record = getRecordStore().find((r) => r.id === id);
  if (!record) return null;
  const store = getAdminStore();
  const meta = store.meta.get(id) ?? { history: [] };
  return {
    ...record,
    history: meta.history,
    rejection: meta.rejection,
    assignment: meta.assignment,
    evidence: meta.evidence,
    openFlags: store.flags.filter((f) => f.reportId === id && f.status === "open").length,
  };
}

const byNewest = (a: AdminReport, b: AdminReport) => b.submittedAt.localeCompare(a.submittedAt);

/** GET /admin/reports?status=... */
export async function listAdminReports(statuses?: ReportStatus[]): Promise<AdminReport[]> {
  return getRecordStore()
    .map((r) => build(r.id)!)
    .filter((r) => !statuses || statuses.includes(r.status))
    .sort(byNewest);
}

/** GET /admin/reports/:id */
export async function getAdminReport(id: string): Promise<AdminReport | null> {
  return build(id);
}

/** GET /admin/municipalities */
export async function listMunicipalities(): Promise<Municipality[]> {
  return MUNICIPALITIES;
}

/** GET /admin/overview */
export async function getAdminOverview() {
  const all = await listAdminReports();
  const count = (s: ReportStatus) => all.filter((r) => r.status === s).length;
  const flags = await listFlags("open");
  const evidence = await listEvidenceRequests("pending");
  return {
    total: all.length,
    pending: count("pending"),
    underReview: count("under_review"),
    approved: count("approved"),
    inProgress: count("in_progress"),
    resolved: count("resolved"),
    rejected: count("rejected"),
    awaitingReview: count("pending") + count("under_review"),
    openFlags: flags.length,
    pendingEvidence: evidence.length,
  };
}

function push(id: string, entry: Omit<HistoryEntry, "at">) {
  getAdminStore().meta.get(id)?.history.push({ ...entry, at: new Date().toISOString() });
}

const fail = (error: string): ActionResult => ({ ok: false, error });

/** POST /admin/reports/:id/approve */
export async function approveReport(id: string): Promise<ActionResult> {
  await mockLatency();
  const r = getRecordStore().find((x) => x.id === id);
  if (!r) return fail("This report no longer exists.");
  if (r.status !== "pending" && r.status !== "under_review")
    return fail("This report was already reviewed by someone else. Refresh the page.");
  r.status = "approved";
  push(id, { label: "Approved", tone: "good", note: "Published on the public map" });
  return { ok: true, message: "Report approved and published on the public map." };
}

/** POST /admin/reports/:id/reject  { reason, message } */
export async function rejectReport(
  id: string,
  input: { reason: string; message: string },
): Promise<ActionResult> {
  await mockLatency();
  if (!input.reason.trim()) return fail("Choose a rejection reason.");
  const r = getRecordStore().find((x) => x.id === id);
  if (!r) return fail("This report no longer exists.");
  if (r.status !== "pending" && r.status !== "under_review")
    return fail("This report was already reviewed by someone else. Refresh the page.");
  r.status = "rejected";
  const meta = getAdminStore().meta.get(id);
  if (meta)
    meta.rejection = {
      reason: input.reason,
      message: input.message.trim(),
      at: new Date().toISOString(),
      by: ACTOR,
    };
  push(id, { label: "Rejected", tone: "bad", note: input.reason });
  return { ok: true, message: "Report rejected. The reporter will see the reason." };
}

/** POST /admin/reports/:id/assign  { municipalityId } */
export async function assignMunicipality(
  id: string,
  municipalityId: string,
): Promise<ActionResult> {
  await mockLatency();
  const muni = MUNICIPALITIES.find((m) => m.id === municipalityId);
  if (!muni) return fail("Choose a municipality first.");
  const r = getRecordStore().find((x) => x.id === id);
  if (!r) return fail("This report no longer exists.");
  if (r.status !== "approved")
    return fail("Only approved reports can be assigned. Refresh the page.");
  const meta = getAdminStore().meta.get(id);
  if (meta) meta.assignment = { municipalityId, at: new Date().toISOString(), by: ACTOR };
  r.status = "in_progress";
  push(id, { label: "In progress", tone: "warn", note: `Assigned to ${muni.name}` });
  return { ok: true, message: `Assigned to ${muni.name}. The report is now In Progress.` };
}

/** GET /admin/evidence?status=pending */
export async function listEvidenceRequests(
  status?: "pending" | "approved" | "rejected",
): Promise<AdminReport[]> {
  const all = await listAdminReports();
  return all
    .filter((r) => r.evidence && (!status || r.evidence.status === status))
    .sort((a, b) => b.evidence!.submittedAt.localeCompare(a.evidence!.submittedAt));
}

/** POST /admin/evidence/:reportId/approve */
export async function approveEvidence(id: string): Promise<ActionResult> {
  await mockLatency();
  const r = getRecordStore().find((x) => x.id === id);
  const ev = getAdminStore().meta.get(id)?.evidence;
  if (!r || !ev) return fail("This evidence request no longer exists.");
  if (ev.status !== "pending") return fail("This evidence was already verified. Refresh the page.");
  ev.status = "approved";
  ev.decision = { at: new Date().toISOString(), by: ACTOR };
  r.status = "resolved";
  push(id, { label: "Resolved", tone: "good", note: "Completion evidence approved" });
  return { ok: true, message: "Evidence approved. The report is now Resolved." };
}

/** POST /admin/evidence/:reportId/reject  { reason, message } */
export async function rejectEvidence(
  id: string,
  input: { reason: string; message: string },
): Promise<ActionResult> {
  await mockLatency();
  if (!input.reason.trim()) return fail("Choose a rejection reason.");
  const ev = getAdminStore().meta.get(id)?.evidence;
  if (!ev) return fail("This evidence request no longer exists.");
  if (ev.status !== "pending") return fail("This evidence was already verified. Refresh the page.");
  ev.status = "rejected";
  ev.decision = {
    reason: input.reason,
    message: input.message.trim(),
    at: new Date().toISOString(),
    by: ACTOR,
  };
  push(id, { label: "Evidence rejected", tone: "bad", note: input.reason });
  return { ok: true, message: "Evidence rejected. The municipality will be asked to resubmit." };
}

/** GET /admin/flags?status=open */
export async function listFlags(status?: ReportFlag["status"]): Promise<ReportFlag[]> {
  return getAdminStore()
    .flags.filter((f) => !status || f.status === status)
    .sort((a, b) => b.flaggedAt.localeCompare(a.flaggedAt));
}

/** POST /admin/flags/:id/dismiss  { note } */
export async function dismissFlag(flagId: string, note: string): Promise<ActionResult> {
  await mockLatency();
  const f = getAdminStore().flags.find((x) => x.id === flagId);
  if (!f) return fail("This flag no longer exists.");
  if (f.status !== "open") return fail("This flag was already handled. Refresh the page.");
  f.status = "dismissed";
  f.resolution = { note: note.trim(), at: new Date().toISOString(), by: ACTOR };
  return { ok: true, message: "Flag dismissed. The report stays public." };
}

/** POST /admin/flags/:id/unpublish  { note }  (moves the report back to Under review) */
export async function unpublishFlaggedReport(flagId: string, note: string): Promise<ActionResult> {
  await mockLatency();
  const f = getAdminStore().flags.find((x) => x.id === flagId);
  if (!f) return fail("This flag no longer exists.");
  if (f.status !== "open") return fail("This flag was already handled. Refresh the page.");
  const r = getRecordStore().find((x) => x.id === f.reportId);
  if (!r) return fail("The flagged report no longer exists.");
  f.status = "actioned";
  f.resolution = { note: note.trim(), at: new Date().toISOString(), by: ACTOR };
  r.status = "under_review";
  push(r.id, { label: "Under review", tone: "info", note: `Unpublished after flag: ${f.reason}` });
  return { ok: true, message: "Report unpublished and moved back to Under review." };
}
