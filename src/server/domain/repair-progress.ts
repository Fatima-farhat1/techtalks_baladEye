/** TB-78: progress updates compatible with assignment already starting work. */
import type { SessionUser } from "../auth/session";
import { HttpError } from "../http";
import type { ReportDoc } from "../models/report";
import type { ProgressInput } from "../validation/progress";
import { canViewReport } from "./access";
import { historyEntry } from "./history";

type MunicipalityUser = SessionUser & { role: "municipality"; municipalityId: string };

export function requireProgressUser(user: SessionUser | null): asserts user is MunicipalityUser {
  if (!user) throw new HttpError(401, "Please log in to continue.");
  if (user.role !== "municipality") throw new HttpError(403, "Only municipality staff can update repair progress.");
  if (!user.municipalityId) throw new HttpError(403, "Your account is not linked to a municipality.");
}

/** Builds an atomic update without changing the supplied report or accessing a database. */
export function planProgressUpdate(
  report: ReportDoc | null,
  user: SessionUser | null,
  input: ProgressInput,
  at = new Date(),
) {
  requireProgressUser(user);
  if (!report || !canViewReport(report, user)) throw new HttpError(404, "We couldn't find this report.");
  if ((report.status !== "approved" && report.status !== "in_progress") || report.evidence?.status === "pending") {
    throw new HttpError(409, "Progress cannot be updated in this report's current state. Refresh the page.");
  }
  const note = input.note?.trim();
  // Abbas's assignment action already sets in_progress. A later update must
  // add actual information rather than repeat the same status without a note.
  if (report.status === "in_progress" && !note) {
    throw new HttpError(400, "Add a progress note for a report already in progress.");
  }

  return {
    filter: {
      code: report.code,
      "assignment.municipalityId": user.municipalityId,
      status: report.status,
      "evidence.status": { $ne: "pending" as const },
    },
    update: {
      $set: { status: "in_progress" as const },
      $push: {
        history: historyEntry("progress", "in_progress", {
          at,
          note: note || undefined,
          by: { id: user.id, name: user.fullName, role: "municipality" },
        }),
      },
    },
  };
}

export type ProgressUpdatePlan = ReturnType<typeof planProgressUpdate>;
