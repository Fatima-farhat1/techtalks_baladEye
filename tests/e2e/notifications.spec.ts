/** Notifications stored in MongoDB: every status change notifies the reporter (main's bell menu). */
import { expect, test, type APIRequestContext } from "@playwright/test";
import { NotificationModel } from "@/server/models/notification";
import { apiAs, loginAs } from "./helpers/auth";
import { resetDb } from "./helpers/db";
import { createReport, createUser } from "./helpers/factories";

let owner: APIRequestContext;
let other: APIRequestContext;
let admin: APIRequestContext;
let me: { id: string; name: string };
let otherUser: { id: string; name: string };

test.beforeAll(async ({ playwright }) => {
  await resetDb();
  me = await createUser({ email: "reporter@e2e.test" });
  otherUser = await createUser({ email: "other@e2e.test" });
  await createUser({ email: "admin@e2e.test", role: "admin" });
  owner = await apiAs(playwright, "reporter@e2e.test");
  other = await apiAs(playwright, "other@e2e.test");
  admin = await apiAs(playwright, "admin@e2e.test");
});

test.beforeEach(async () => {
  await NotificationModel.deleteMany({});
});

const mine = () => ({ reporter: { id: me.id, name: me.name } });
const list = async (api = owner) => {
  const response = await api.get("/api/notifications");
  expect(response.status()).toBe(200);
  return (await response.json()) as { items: { id: string; code: string; status: string; read: boolean; title: string }[]; unread: number };
};

test("approve, assign and evidence approval each notify the reporter once", async () => {
  const { code } = await createReport({ ...mine(), title: "Pothole on my street" });
  expect((await admin.post(`/api/admin/reports/${code}/approve`)).status()).toBe(200);
  expect((await admin.post(`/api/admin/reports/${code}/assign`, { data: { municipalityId: "m-beirut" } })).status()).toBe(200);

  const waiting = await createReport({ ...mine(), status: "in_progress", evidence: "pending" });
  expect((await admin.post(`/api/admin/evidence/${waiting.code}/approve`)).status()).toBe(200);

  const { items, unread } = await list();
  expect(unread).toBe(3);
  expect(items.map((i) => [i.code, i.status])).toEqual([
    [waiting.code, "resolved"],
    [code, "in_progress"],
    [code, "approved"],
  ]);
  expect(items[1]).toMatchObject({ title: "Pothole on my street", read: false });

  // A refused (409) second decision adds nothing.
  expect((await admin.post(`/api/admin/reports/${code}/approve`)).status()).toBe(409);
  expect((await list()).unread).toBe(3);
});

test("rejection notifies; other people's reports and other users see nothing", async () => {
  const { code } = await createReport(mine());
  const response = await admin.post(`/api/admin/reports/${code}/reject`, { data: { reason: "Duplicate report" } });
  expect(response.status()).toBe(200);
  const someoneElses = await createReport();
  await admin.post(`/api/admin/reports/${someoneElses.code}/approve`);

  expect((await list()).items.map((i) => [i.code, i.status])).toEqual([[code, "rejected"]]);
  expect(await list(other)).toEqual({ items: [], unread: 0 });
});

test("marking as read: one, all, and never someone else's", async () => {
  for (let i = 0; i < 3; i++) {
    const { code } = await createReport(mine());
    await admin.post(`/api/admin/reports/${code}/approve`);
  }
  const theirs = await createReport({ reporter: otherUser });
  await admin.post(`/api/admin/reports/${theirs.code}/approve`);
  const [first] = (await list()).items;
  const [othersOne] = (await list(other)).items;

  // Someone else's id is ignored.
  expect(await (await owner.post("/api/notifications/read", { data: { ids: [othersOne.id] } })).json()).toEqual({ unread: 3 });
  expect((await list(other)).unread).toBe(1);

  expect(await (await owner.post("/api/notifications/read", { data: { ids: [first.id] } })).json()).toEqual({ unread: 2 });
  expect(await (await owner.post("/api/notifications/read")).json()).toEqual({ unread: 0 });
  expect((await list()).items.every((i) => i.read)).toBe(true);
});

test("the API is private and validates its input", async ({ request }) => {
  expect((await request.get("/api/notifications")).status()).toBe(401);
  expect((await request.post("/api/notifications/read")).status()).toBe(401);
  for (const data of [{ ids: "all" }, { ids: ["not-an-id"] }, { ids: Array(101).fill("a".repeat(24)) }]) {
    expect((await owner.post("/api/notifications/read", { data })).status()).toBe(400);
  }
  const bad = await owner.post("/api/notifications/read", { data: "{oops", headers: { "content-type": "application/json" } });
  expect(bad.status()).toBe(400);
});

test("the bell shows database notifications and 'Mark all as read' is saved", async ({ page }) => {
  const { code } = await createReport({ ...mine(), title: "Broken streetlight near school" });
  await admin.post(`/api/admin/reports/${code}/approve`);

  await loginAs(page, "reporter@e2e.test", "resident");
  const bell = page.getByRole("button", { name: "Notifications" }).first();
  await expect(bell).toContainText("1");
  await bell.click();
  const menu = page.getByRole("menu");
  await expect(menu.getByText("Report approved")).toBeVisible();
  await expect(menu.getByText(`#${code} Broken streetlight near school`)).toBeVisible();

  await menu.getByRole("button", { name: "Mark all as read" }).click();
  await expect(bell).not.toContainText("1");
  await expect.poll(async () => (await list()).unread).toBe(0);

  // Stored on the server: a fresh page still shows them as read.
  await page.reload({ waitUntil: "networkidle" });
  await expect(page.getByRole("button", { name: "Notifications" }).first()).not.toContainText("1");
});
