"use server";

import { revalidatePath } from "next/cache";
import { requireAdminAction } from "./auth";
import * as service from "./data/admin.service";
import type { ActionResult } from "./types";

/**
 * Server Actions called by the admin UI. Each one:
 *  1. re-checks the admin session (actions are public HTTP endpoints, the
 *     layout guard alone does not protect them),
 *  2. calls the service (mock now, real API later),
 *  3. revalidates the admin pages so lists and counters refresh.
 */

async function run(fn: () => Promise<ActionResult>): Promise<ActionResult> {
  try {
    await requireAdminAction();
    const result = await fn();
    if (result.ok) {
      revalidatePath("/admin", "layout");
      revalidatePath("/reports", "layout");
    }
    return result;
  } catch (e) {
    if (e instanceof Error && e.message === "UNAUTHORIZED")
      return { ok: false, error: "Your session expired. Please log in again." };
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

export async function dismissFlagAction(flagId: string, note: string): Promise<ActionResult> {
  return run(() => service.dismissFlag(flagId, note));
}

export async function unpublishFlaggedAction(flagId: string, note: string): Promise<ActionResult> {
  return run(() => service.unpublishFlaggedReport(flagId, note));
}
