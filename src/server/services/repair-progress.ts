/** TB-78: append municipality progress in one ownership- and state-guarded write. */
import type { SessionUser } from "../auth/session";
import { canViewReport } from "../domain/access";
import { planProgressUpdate, requireProgressUser, type ProgressUpdatePlan } from "../domain/repair-progress";
import { HttpError } from "../http";
import { ReportModel, type ReportDoc } from "../models/report";
import type { ProgressInput } from "../validation/progress";
import { notifyReporter, notifyStaff } from "./notifications";

/** A persistence boundary lets the service rules be tested without a running database. */
export interface RepairProgressStore {
  findAssigned(code: string, municipalityId: string): Promise<ReportDoc | null>;
  applyProgress(plan: ProgressUpdatePlan): Promise<ReportDoc | null>;
}

const reportStore: RepairProgressStore = {
  findAssigned: (code, municipalityId) =>
    ReportModel.findOne({ code, "assignment.municipalityId": municipalityId }).lean<ReportDoc>(),
  applyProgress: ({ filter, update }) =>
    ReportModel.findOneAndUpdate(filter, update, { returnDocument: "after", runValidators: true }).lean<ReportDoc>(),
};

export async function updateRepairProgress(
  code: string,
  input: ProgressInput,
  user: SessionUser | null,
  store: RepairProgressStore = reportStore,
  notify: (report: ReportDoc) => Promise<void> = async (report) => { await Promise.all([notifyReporter(report, report.history.at(-1)), notifyStaff(report, report.history.at(-1))]); },
): Promise<ReportDoc> {
  requireProgressUser(user);
  const report = await store.findAssigned(code, user.municipalityId);
  const plan = planProgressUpdate(report, user, input);
  const updated = await store.applyProgress(plan);
  if (updated) {
    await notify(updated);
    return updated;
  }

  // An admin or another request may have changed the assignment or state since the read.
  const latest = await store.findAssigned(code, user.municipalityId);
  if (!latest || !canViewReport(latest, user)) throw new HttpError(404, "We couldn't find this report.");
  throw new HttpError(409, "This report changed before progress could be updated. Refresh the page.");
}
