/** Actual rule and service execution with an injected store; no MongoDB or Next server. */
import { expect, test } from "@playwright/test";
import { Types } from "mongoose";
import type { SessionUser } from "@/server/auth/session";
import { planProgressUpdate, type ProgressUpdatePlan } from "@/server/domain/repair-progress";
import type { ReportDoc } from "@/server/models/report";
import { updateRepairProgress as updateWithNotifications, type RepairProgressStore } from "@/server/services/repair-progress";

const updateRepairProgress = (...args: Parameters<typeof updateWithNotifications>) => updateWithNotifications(args[0], args[1], args[2], args[3], async () => {});

const at = new Date("2026-12-01T12:00:00Z");
const user: SessionUser = { id: "staff-1", fullName: "Municipality Staff", username: "staff", usernameAr: "", email: "staff@test.invalid", role: "municipality", municipalityId: "m-beirut" };
const input = { status: "in_progress" as const, note: "Crew started repairs" };
function report(extra: Partial<ReportDoc> = {}): ReportDoc {
  return {
    _id: new Types.ObjectId(), code: "BE-1001", status: "approved", category: "pothole",
    title: "Pothole", description: "A sufficiently detailed report description.", address: "Test street",
    city: "Beirut", latitude: 33.89, longitude: 35.5,
    reporter: { id: "resident-1", name: "Resident" },
    submittedAt: at, history: [{ event: "approved", status: "approved", at }],
    assignment: { municipalityId: "m-beirut", at, by: { id: "admin-1", name: "Admin" } },
    ...extra,
  };
}
function storeFor(initial: ReportDoc | null) {
  let current = initial;
  let reads = 0;
  const plans: ProgressUpdatePlan[] = [];
  const scopes: string[][] = [];
  const store: RepairProgressStore = {
    async findAssigned(code, municipalityId) { reads++; scopes.push([code, municipalityId]); return current; },
    async applyProgress(plan) {
      plans.push(plan);
      if (!current) return null;
      current = { ...current, status: plan.update.$set.status, history: [...current.history, plan.update.$push.history] };
      return current;
    },
  };
  return { store, plans, scopes, reads: () => reads, current: () => current };
}

test("assigned staff can plan approved-to-in-progress without mutating the report", () => {
  const original = report();
  const before = JSON.stringify(original);
  const plan = planProgressUpdate(original, user, input, at);
  expect(plan.filter).toEqual({ code: "BE-1001", "assignment.municipalityId": "m-beirut", status: "approved", "evidence.status": { $ne: "pending" } });
  expect(plan.update.$set).toEqual({ status: "in_progress" });
  expect(plan.update.$push.history).toEqual({ event: "progress", status: "in_progress", at, note: input.note, by: { id: user.id, name: user.fullName, role: "municipality" } });
  expect(JSON.stringify(original)).toBe(before);
});

test("a missing note is permitted", () => {
  expect(planProgressUpdate(report(), user, { status: "in_progress" }, at).update.$push.history.note).toBeUndefined();
});

test("signed-out, resident, admin, and unlinked users are rejected before any read", async () => {
  for (const [actor, status] of [
    [null, 401], [{ ...user, role: "resident" }, 403], [{ ...user, role: "admin" }, 403],
    [{ ...user, municipalityId: undefined }, 403],
  ] as [SessionUser | null, number][]) {
    const fake = storeFor(report());
    await expect(updateRepairProgress("BE-1001", input, actor, fake.store)).rejects.toMatchObject({ status });
    expect(fake.reads()).toBe(0); expect(fake.plans).toHaveLength(0);
  }
});

test("another municipality cannot start a repair", async () => {
  const fake = storeFor(report());
  await expect(updateRepairProgress("BE-1001", input, { ...user, municipalityId: "m-tripoli" }, fake.store)).rejects.toMatchObject({ status: 404 });
  expect(fake.plans).toHaveLength(0);
});

test("unassigned and missing reports return 404 without a write", async () => {
  for (const row of [null, report({ assignment: undefined })]) {
    const fake = storeFor(row);
    await expect(updateRepairProgress("BE-1001", input, user, fake.store)).rejects.toMatchObject({ status: 404 });
    expect(fake.plans).toHaveLength(0);
  }
});

test("private report statuses remain hidden despite an old assignment", async () => {
  for (const status of ["pending", "under_review", "rejected"] as const) {
    const fake = storeFor(report({ status }));
    await expect(updateRepairProgress("BE-1001", input, user, fake.store)).rejects.toMatchObject({ status: 404 });
    expect(fake.plans).toHaveLength(0);
  }
});

test("resolved reports cannot receive municipality progress updates", async () => {
  for (const status of ["resolved"] as const) {
    const fake = storeFor(report({ status }));
    await expect(updateRepairProgress("BE-1001", input, user, fake.store)).rejects.toMatchObject({ status: 409 });
    expect(fake.plans).toHaveLength(0);
  }
});

test("pending repair evidence prevents a new start", () => {
  const evidence = { status: "pending" as const, photoFileId: "test-photo", comment: "", submittedAt: at, submittedBy: { id: user.id, name: user.fullName } };
  expect(() => planProgressUpdate(report({ evidence }), user, input, at)).toThrow("Progress cannot be updated in this report's current state.");
});

test("the service scopes the read, saves one update and one history entry, and returns the result", async () => {
  const fake = storeFor(report());
  const updated = await updateRepairProgress("BE-1001", input, user, fake.store);
  expect(fake.scopes).toEqual([["BE-1001", "m-beirut"]]);
  expect(fake.plans).toHaveLength(1); expect(updated.status).toBe("in_progress");
  expect(updated.history).toHaveLength(2); expect(updated.history.at(-1)?.by?.id).toBe(user.id);
  expect(updated.history.at(-1)?.at).toBeInstanceOf(Date);
});

test("successive progress notes are retained without changing In Progress", async () => {
  const fake = storeFor(report({ status: "in_progress" }));
  await updateRepairProgress("BE-1001", input, user, fake.store);
  await updateRepairProgress("BE-1001", { ...input, note: "Patching is underway" }, user, fake.store);
  expect(fake.plans).toHaveLength(2); expect(fake.current()?.history).toHaveLength(3);
  expect(fake.current()?.status).toBe("in_progress");
  expect(fake.current()?.history.slice(-2).map(entry => entry.note)).toEqual([input.note, "Patching is underway"]);
});

test("a concurrent state change returns 409 without retrying the write", async () => {
  const fake = storeFor(report());
  fake.store.applyProgress = async (plan) => { fake.plans.push(plan); return null; };
  await expect(updateRepairProgress("BE-1001", input, user, fake.store)).rejects.toMatchObject({ status: 409 });
  expect(fake.reads()).toBe(2); expect(fake.plans).toHaveLength(1);
});

test("withdrawn or reassigned reports return 404 after a conflicting write", async () => {
  for (const latest of [null, report({ status: "under_review" }), report({ assignment: { municipalityId: "m-tripoli", at, by: { id: "admin-1", name: "Admin" } } })]) {
    let reads = 0;
    const store: RepairProgressStore = { findAssigned: async () => ++reads === 1 ? report() : latest, applyProgress: async () => null };
    await expect(updateRepairProgress("BE-1001", input, user, store)).rejects.toMatchObject({ status: 404 });
  }
});

test("reports already In Progress accept a note with the existing assignment", async () => {
  const fake = storeFor(report({ status: "in_progress" }));
  const updated = await updateRepairProgress("BE-1001", { ...input, note: "  Crew cleared the site  " }, user, fake.store);
  expect(fake.plans[0].filter.status).toBe("in_progress");
  expect(updated.status).toBe("in_progress");
  expect(updated.history.at(-1)?.note).toBe("Crew cleared the site");
  expect(updated.assignment?.municipalityId).toBe("m-beirut");
});

test("an already In Progress report requires a meaningful note", async () => {
  for (const note of [undefined, "", "  ", "\n\t"]) {
    const fake = storeFor(report({ status: "in_progress" }));
    await expect(updateRepairProgress("BE-1001", { status: "in_progress", note }, user, fake.store)).rejects.toMatchObject({ status: 400 });
    expect(fake.plans).toHaveLength(0);
  }
});
