"use server";

import { revalidatePath } from "next/cache";
import * as service from "./data/admin.service";
import type { ActionResult } from "./types";

/**
 * Server Actions called by the admin UI. Each one:
 *  1. calls the service, which checks that the caller is a signed-in admin and
 *     validates the arguments (actions are public endpoints),
 *  2. revalidates the admin pages so lists and counters refresh.
 */

async function run(fn: () => Promise<ActionResult>): Promise<ActionResult> {
  try {
    const result = await fn();
    if (result.ok) {
      revalidatePath("/admin", "layout");
      revalidatePath("/explore", "layout");
    }
    return result;
  } catch {
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}

export async function approveReportAction(id: string): Promise<ActionResult> {
  return run(() => service.approveReport(id));
}

export async function rejectReportAction(
  id: string,
  reason: string,
  message: string,
): Promise<ActionResult> {
  return run(() => service.rejectReport(id, { reason, message }));
}

export async function assignMunicipalityAction(
  id: string,
  municipalityId: string,
): Promise<ActionResult> {
  return run(() => service.assignMunicipality(id, municipalityId));
}

export async function approveEvidenceAction(id: string): Promise<ActionResult> {
  return run(() => service.approveEvidence(id));
}

export async function rejectEvidenceAction(
  id: string,
  reason: string,
  message: string,
): Promise<ActionResult> {
  return run(() => service.rejectEvidence(id, { reason, message }));
}

export async function markMessageHandledAction(id: string): Promise<ActionResult> {
  return run(() => service.markMessageHandled(id));
}

export async function addStaffAction(input: { email: string; role: string; municipalityId?: string }): Promise<ActionResult> {
  return run(() => service.addStaff(input));
}

export async function removeStaffAction(id: string): Promise<ActionResult> {
  return run(() => service.removeStaff(id));
}

export async function changeStaffRoleAction(id: string, input: { role: string; municipalityId?: string }): Promise<ActionResult> {
  return run(() => service.changeStaffRole(id, input));
}

export async function deleteReportAction(id: string): Promise<ActionResult> {
  return run(async () => {
    const result = await service.deleteReport(id);
    if (result.ok) revalidatePath("/municipality", "layout");
    return result;
  });
}

export async function dismissFlagAction(flagId: string, note: string): Promise<ActionResult> {
  return run(() => service.dismissFlag(flagId, note));
}

export async function unpublishFlaggedAction(flagId: string, note: string): Promise<ActionResult> {
  return run(() => service.unpublishFlaggedReport(flagId, note));
}
