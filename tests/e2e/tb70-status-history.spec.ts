/** Real history persistence checks, prepared for the deferred isolated replica-set run. */
import { expect, test, type APIRequestContext, type PlaywrightWorkerArgs } from "@playwright/test";
import { historyEntry } from "@/server/domain/history";
import { ReportModel } from "@/server/models/report";
import { FlagModel } from "@/server/models/flag";
import { apiAs, loginAs } from "./helpers/auth";
import { resetDb } from "./helpers/db";
import { createReport, createUser } from "./helpers/factories";
import { jpeg } from "./helpers/files";

let owner: { id: string; name: string };
const clients: APIRequestContext[] = [];
async function client(playwright: PlaywrightWorkerArgs["playwright"], name = "owner") {
  const api = await apiAs(playwright, `${name}@tb70.test`); clients.push(api); return api;
}
const stored = (code: string) => ReportModel.findOne({ code }).orFail().lean();
const photo = () => ({ name: "repair.jpg", mimeType: "image/jpeg", buffer: jpeg() });
test.beforeEach(async () => {
  await resetDb(); owner = await createUser({ email: "owner@tb70.test", fullName: "Private TB70 Owner" });
  await createUser({ email: "admin@tb70.test", role: "admin" });
  await createUser({ email: "staff@tb70.test", role: "municipality", municipalityId: "m-beirut" });
});
test.afterEach(async () => { await Promise.all(clients.splice(0).map(api => api.dispose())); });

test("TB-70 real submission through repair rejection/resubmission stores the complete ordered history", async ({ playwright }) => {
  const resident = await client(playwright); const admin = await client(playwright, "admin"); const staff = await client(playwright, "staff");
  const submitted = await resident.post("/api/reports", { multipart: { category: "potholes", description: "A deep pothole next to the school gate.",
    address: "Main Street, Beirut", latitude: "33.8938", longitude: "35.5018", photo: photo() } });
  expect(submitted.status()).toBe(201); const code = (await submitted.json()).id;
  expect((await admin.post(`/api/admin/reports/${code}/approve`)).status()).toBe(200);
  expect((await admin.post(`/api/admin/reports/${code}/assign`, { data: { municipalityId: "m-beirut" } })).status()).toBe(200);
  expect((await staff.patch(`/api/reports/${code}/status`, { data: { status: "in_progress", note: "Crew on site." } })).status()).toBe(200);
  expect((await staff.post(`/api/reports/${code}/repair-evidence`, { multipart: { comment: "First repair.", photo: photo() } })).status()).toBe(200);
  expect((await admin.post(`/api/admin/evidence/${code}/reject`, { data: { reason: "Other", message: "Finish the edge." } })).status()).toBe(200);
  expect((await staff.patch(`/api/reports/${code}/status`, { data: { status: "in_progress", note: "Finishing the edge." } })).status()).toBe(200);
  expect((await staff.post(`/api/reports/${code}/repair-evidence`, { multipart: { comment: "Edge finished.", photo: photo() } })).status()).toBe(200);
  expect((await admin.post(`/api/admin/evidence/${code}/approve`)).status()).toBe(200);
  const report = await stored(code); expect(report.status).toBe("resolved");
  expect(report.history.map(entry => entry.event)).toEqual(["submitted", "approved", "assigned", "progress", "evidence_submitted", "evidence_rejected", "progress", "evidence_submitted", "resolved"]);
  expect(report.history.map(entry => entry.by?.role)).toEqual(["resident", "admin", "admin", "municipality", "municipality", "admin", "municipality", "municipality", "admin"]);
  expect(report.history.every(entry => entry.status !== ("waiting_confirmation" as string))).toBe(true);
  const times = report.history.map(entry => entry.at.getTime()); expect(times).toEqual([...times].sort((a, b) => a - b));
  const own = await (await resident.get(`/api/reports/${code}`)).json(); expect(own.history).toHaveLength(9); expect(own.history[4].status).toBe("waiting_confirmation");
});
test("TB-70 rejected/duplicate admin decisions never append a second decision event", async ({ playwright }) => {
  const report = await createReport({ reporter: owner }); const admin = await client(playwright, "admin");
  expect((await admin.post(`/api/admin/reports/${report.code}/reject`, { data: { reason: "Other", message: "Clarify the address." } })).status()).toBe(200);
  expect((await admin.post(`/api/admin/reports/${report.code}/approve`)).status()).toBe(409);
  expect((await stored(report.code)).history.map(entry => entry.event)).toEqual(["submitted", "rejected"]);
});
test("TB-70 pending evidence prevents extra progress or duplicate submission history", async ({ playwright }) => {
  const report = await createReport({ status: "in_progress", evidence: "pending", reporter: owner }); const staff = await client(playwright, "staff");
  const before = (await stored(report.code)).history;
  expect((await staff.patch(`/api/reports/${report.code}/status`, { data: { status: "in_progress", note: "Another update." } })).status()).toBe(409);
  expect((await staff.post(`/api/reports/${report.code}/repair-evidence`, { multipart: { comment: "Duplicate.", photo: photo() } })).status()).toBe(409);
  expect((await stored(report.code)).history).toEqual(before);
});
test("TB-70 flag unpublication appends one history entry together with the decision", async ({ playwright }) => {
  const report = await createReport({ status: "approved", reporter: owner }); const admin = await client(playwright, "admin");
  const flag = await FlagModel.create({ reportCode: report.code, reason: "Wrong location" });
  const url = `/api/admin/flags/${flag._id.toString()}/unpublish`;
  expect((await admin.post(url, { data: { note: "Review the location." } })).status()).toBe(200);
  const after = await stored(report.code); expect(after.status).toBe("under_review"); expect(after.history.map(entry => entry.event)).toEqual(["submitted", "unpublished"]);
  expect(after.history.at(-1)?.note).toBe("Unpublished after flag: Wrong location");
  expect((await FlagModel.findById(flag._id).orFail().lean()).resolution?.note).toBe("Review the location.");
  expect((await admin.post(url, { data: {} })).status()).toBe(409); expect((await stored(report.code)).history).toEqual(after.history);
});
test("TB-70 public JSON strips history while the owner/admin retain authorized timelines", async ({ playwright, request }) => {
  const report = await createReport({ status: "in_progress", reporter: owner });
  await ReportModel.updateOne({ code: report.code }, { $push: { history: historyEntry("progress", "in_progress", { note: "Crew on site.", by: { id: "staff", name: "Private staff", role: "municipality" } }) } });
  const publicBody = await (await request.get(`/api/public/reports/${report.code}`)).json(); expect(publicBody.history).toEqual([]);
  const resident = await client(playwright); const admin = await client(playwright, "admin");
  const own = await (await resident.get(`/api/reports/${report.code}`)).json(); expect(own.history.at(-1).comment).toBe("Crew on site.");
  expect(JSON.stringify(own.history)).not.toContain("Private staff");
  const adminView = await (await admin.get(`/api/admin/reports/${report.code}`)).json(); expect(adminView.history.at(-1).label).toBe("Progress update");
});
test("TB-70 resident timeline renders persisted progress comments", async ({ page }) => {
  const report = await createReport({ status: "in_progress", title: "TB70 history display", reporter: owner });
  await ReportModel.updateOne({ code: report.code }, { $push: { history: historyEntry("progress", "in_progress", { note: "TB70 crew arrived.", at: new Date("2026-12-04T08:00:00Z") }) } });
  await loginAs(page, "owner@tb70.test", "resident"); await page.goto(`/report/${report.code}`);
  await expect(page.getByText("Status history", { exact: true })).toBeVisible(); await expect(page.getByText("TB70 crew arrived.", { exact: true })).toBeVisible();
});
