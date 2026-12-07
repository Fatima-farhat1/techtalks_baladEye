import { redirect } from "next/navigation";
import { ZodError } from "zod";
import type { ReportStatus } from "@/features/reports/types";
import { getSessionUser } from "@/server/auth/session";
import { dbConnect } from "@/server/db";
import { MUNICIPALITIES } from "@/server/domain/municipalities";
import { HttpError } from "@/server/http";
import type { Actor } from "@/server/models/report";
import * as messages from "@/server/services/messages";
import type { AdminMessage } from "@/server/services/messages";
import * as moderation from "@/server/services/moderation";
import * as staff from "@/server/services/staff";
import type { StaffMember } from "@/server/services/staff";
import {
  evidenceRejection,
  flagId as flagIdRule,
  flagNote,
  messageId,
  municipalityId as municipalityRule,
  reportCode,
  reportRejection,
  staffInvite,
  staffRoleChange,
  userId,
} from "@/server/validation/admin";
import type { ActionResult, AdminReport, Municipality, ReportFlag } from "../types";

/**
 * Admin data + actions. SERVER-SIDE ONLY (never import from a "use client" file).
 *
 * A thin layer over `server/services/moderation`, which the /api/admin routes use
 * too. It adds the two things the console needs: the admin check, and errors turned
 * into `ActionResult`. See docs/admin-api-contract.md.
 */

/** For reads (server components): only admins get data, everyone else goes to the login page. */
async function adminRead<T>(read: () => Promise<T>): Promise<T> {
  if ((await getSessionUser())?.role !== "admin") redirect("/login");
  await dbConnect();
  return read();
}

const fail = (error: string): ActionResult => ({ ok: false, error });

/** For changes (server actions): never redirects, because the action would swallow it. */
async function adminChange(change: (admin: Actor) => Promise<{ message: string }>): Promise<ActionResult> {
  const user = await getSessionUser();
  if (user?.role !== "admin") return fail("Your session has expired. Log in again.");
  await dbConnect();
  try {
    const { message } = await change({ id: user.id, name: user.fullName });
    return { ok: true, message };
  } catch (error) {
    if (error instanceof HttpError) return fail(error.message);
    if (error instanceof ZodError) return fail(error.issues[0].message);
    throw error;
  }
}

export async function listMessages(status?: "open" | "handled"): Promise<AdminMessage[]> {
  return adminRead(() => messages.listMessages(status));
}

export async function markMessageHandled(id: string): Promise<ActionResult> {
  return adminChange((admin) => messages.markMessageHandled(messageId.parse(id), admin));
}

export async function listStaff(): Promise<StaffMember[]> {
  return adminRead(() => staff.listStaff());
}

export async function addStaff(input: unknown): Promise<ActionResult> {
  return adminChange((admin) => staff.addStaff(staffInvite.parse(input), admin));
}

export async function removeStaff(id: string): Promise<ActionResult> {
  return adminChange((admin) => staff.removeStaff(userId.parse(id), admin));
}

export async function changeStaffRole(id: string, input: unknown): Promise<ActionResult> {
  return adminChange((admin) => staff.changeStaffRole(userId.parse(id), staffRoleChange.parse(input), admin));
}

export async function deleteReport(id: string): Promise<ActionResult> {
  return adminChange((admin) => moderation.deleteReport(reportCode.parse(id), admin));
}

export async function listAdminReports(statuses?: ReportStatus[]): Promise<AdminReport[]> {
  return adminRead(() => moderation.listAdminReports({ statuses }));
}

export async function getAdminReport(id: string): Promise<AdminReport | null> {
  return adminRead(() => moderation.getAdminReport(id));
}

export async function listMunicipalities(): Promise<Municipality[]> {
  return adminRead(async () => MUNICIPALITIES);
}

export async function getAdminOverview() {
  return adminRead(() => moderation.getAdminOverview());
}

export async function approveReport(id: string): Promise<ActionResult> {
  return adminChange((admin) => moderation.approveReport(reportCode.parse(id), admin));
}

export async function rejectReport(id: string, input: { reason: string; message: string }): Promise<ActionResult> {
  return adminChange((admin) => moderation.rejectReport(reportCode.parse(id), reportRejection.parse(input), admin));
}

export async function assignMunicipality(id: string, municipalityId: string): Promise<ActionResult> {
  return adminChange((admin) =>
    moderation.assignMunicipality(reportCode.parse(id), municipalityRule.parse(municipalityId), admin),
  );
}

export async function listEvidenceRequests(status?: "pending" | "approved" | "rejected"): Promise<AdminReport[]> {
  return adminRead(() => moderation.listEvidenceRequests(status));
}

export async function approveEvidence(id: string): Promise<ActionResult> {
  return adminChange((admin) => moderation.approveEvidence(reportCode.parse(id), admin));
}

export async function rejectEvidence(id: string, input: { reason: string; message: string }): Promise<ActionResult> {
  return adminChange((admin) =>
    moderation.rejectEvidence(reportCode.parse(id), evidenceRejection.parse(input), admin),
  );
}

export async function listFlags(status?: ReportFlag["status"]): Promise<ReportFlag[]> {
  return adminRead(() => moderation.listFlags(status));
}

export async function dismissFlag(flagId: string, note: string): Promise<ActionResult> {
  return adminChange((admin) => moderation.dismissFlag(flagIdRule.parse(flagId), flagNote.parse(note), admin));
}

export async function unpublishFlaggedReport(flagId: string, note: string): Promise<ActionResult> {
  return adminChange((admin) =>
    moderation.unpublishFlaggedReport(flagIdRule.parse(flagId), flagNote.parse(note), admin),
  );
}
