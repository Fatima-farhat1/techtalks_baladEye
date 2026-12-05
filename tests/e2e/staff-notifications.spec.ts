/**
 * Item 9: admins and municipalities get notifications too (stored in MongoDB, read with
 * GET /api/notifications), and every bell refreshes itself every 30 s while the tab is visible.
 */
import { expect, test, type APIRequestContext } from "@playwright/test";
import { ReportModel } from "@/server/models/report";
import { NotificationModel } from "@/server/models/notification";
import { historyEntry } from "@/server/domain/history";
import { notifyStaff } from "@/server/services/notifications";
import { apiAs, loginAs } from "./helpers/auth";
import { resetDb } from "./helpers/db";
import { createReport, createUser } from "./helpers/factories";
import { reportForm } from "./helpers/files";

interface Item { type: string; code: string; title: string; text?: string; status?: string; link: string; read: boolean }

let resident: APIRequestContext;
let admin: APIRequestContext;
let admin2: APIRequestContext;
let beirut: APIRequestContext;
let tripoli: APIRequestContext;
let residentUser: { id: string; name: string };

test.beforeAll(async ({ playwright }) => {
  await resetDb();
  residentUser = await createUser({ email: "resident@e2e.test" });
  await createUser({ email: "admin@e2e.test", role: "admin" });
  await createUser({ email: "admin2@e2e.test", role: "admin" });
  await createUser({ email: "beirut@e2e.test", role: "municipality", municipalityId: "m-beirut" });
  await createUser({ email: "tripoli@e2e.test", role: "municipality", municipalityId: "m-tripoli" });
  [resident, admin, admin2, beirut, tripoli] = await Promise.all(
    ["resident", "admin", "admin2", "beirut", "tripoli"].map((n) => apiAs(playwright, `${n}@e2e.test`)),
  );
});

test.beforeEach(async () => {
  await NotificationModel.deleteMany({});
});

const items = async (api: APIRequestContext) => {
  const response = await api.get("/api/notifications");
  expect(response.status()).toBe(200);
  return ((await response.json()) as { items: Item[] }).items;
};

test("every admin hears about a new report, flag and message", async () => {
  const created = await resident.post("/api/reports", { multipart: reportForm() });
  expect(created.status()).toBe(201);
  const { id: code } = (await created.json()) as { id: string };

  const published = await createReport({ title: "Flag me", status: "approved" });
  expect((await resident.post(`/api/reports/${published.code}/flags`, { data: { reason: "Duplicate or spam" } })).status()).toBe(201);
  await resident.post("/api/contact", {
    data: { name: "Sami", email: "sami@e2e.test", topic: "Other", message: "A question about the map." },
  });

  for (const api of [admin, admin2]) {
    const list = await items(api);
    expect(list.map((i) => [i.type, i.text, i.link])).toEqual([
      ["new_message", "New message", "/admin/messages"],
      ["new_flag", "A report was flagged", "/admin/flagged"],
      ["new_report", "New report to review", `/admin/reviews/${code}`],
    ]);
    expect(list[0].title).toBe("Other");
    expect(list[1]).toMatchObject({ code: published.code, title: "Flag me" });
  }
  // Nobody else hears about them.
  expect(await items(resident)).toEqual([]);
  expect(await items(beirut)).toEqual([]);
});

test("a second flag with the same reason only adds to the count: no second notification", async ({ playwright }) => {
  await createUser({ email: "second@e2e.test" });
  const second = await apiAs(playwright, "second@e2e.test");
  const { code } = await createReport({ status: "approved" });
  await resident.post(`/api/reports/${code}/flags`, { data: { reason: "Other" } });
  await second.post(`/api/reports/${code}/flags`, { data: { reason: "Other" } });
  expect((await items(admin)).filter((i) => i.type === "new_flag")).toHaveLength(1);
  await second.dispose();
});

test("the assigned municipality hears about the assignment and rejected evidence", async () => {
  const { code } = await createReport({ status: "approved", title: "Water leak" });
  expect((await admin.post(`/api/admin/reports/${code}/assign`, { data: { municipalityId: "m-beirut" } })).status()).toBe(200);

  const waiting = await createReport({ status: "in_progress", evidence: "pending" }) // assigned to m-beirut;
  const reject = await admin.post(`/api/admin/evidence/${waiting.code}/reject`, { data: { reason: "Repair looks incomplete" } });
  expect(reject.status()).toBe(200);

  expect((await items(beirut)).map((i) => [i.type, i.code, i.text, i.link])).toEqual([
    ["evidence_rejected", waiting.code, "Repair evidence rejected", `/municipality/reports/${waiting.code}`],
    ["report_assigned", code, "New report assigned to you", `/municipality/reports/${code}`],
  ]);
  expect(await items(tripoli)).toEqual([]);
  // The reporter still hears only about the status change, as before.
  expect((await NotificationModel.find({ type: "report_status" }).lean()).map((n) => n.reportCode)).toEqual([code]);
});

test("submitted repair evidence notifies the admins (for teammate D's upload)", async () => {
  // TB-82 will push this history entry through transition(); notifyStaff is what it calls.
  const report = await createReport({ status: "in_progress" });
  const doc = await ReportModel.findOne({ code: report.code }).lean();
  await notifyStaff(doc!, historyEntry("evidence_submitted", "in_progress"));
  expect((await items(admin))[0]).toMatchObject({ type: "evidence_submitted", link: `/admin/evidence/${report.code}` });
});

test("resident items keep their old shape and link", async () => {
  const { code } = await createReport({ reporter: residentUser, title: "My pothole" });
  await admin.post(`/api/admin/reports/${code}/approve`);
  expect(await items(resident)).toEqual([
    expect.objectContaining({ type: "report_status", code, title: "My pothole", status: "approved", link: `/report/${code}` }),
  ]);
  expect((await items(resident))[0].text).toBeUndefined();
});

test("the admin bell shows items and picks up new ones without a reload", async ({ page }) => {
  await page.clock.install();
  await loginAs(page, "admin@e2e.test", "admin");
  await page.goto("/admin", { waitUntil: "networkidle" });
  const bell = page.getByRole("button", { name: "Notifications" });
  await expect(bell).not.toContainText("1");

  const { code } = (await (await resident.post("/api/reports", { multipart: reportForm() })).json()) as { id: string; code: string };
  await page.clock.fastForward(31_000);
  await expect(bell).toContainText("1");

  await bell.click();
  const item = page.getByRole("menu").getByRole("menuitem").first();
  await expect(item).toContainText("New report to review");
  await expect(item).toContainText(`#${code}`);
  await item.click();
  await expect(page).toHaveURL(`/admin/reviews/${code}`);
});
