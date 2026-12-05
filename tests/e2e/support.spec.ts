/**
 * Item 7: contact and misuse forms stored for the admin "Messages" page, and flags from the
 * report page and the misuse form. (Password reset was removed: sign-in is Google only.)
 */
import { expect, test } from "@playwright/test";
import { FlagModel } from "@/server/models/flag";
import { MessageModel } from "@/server/models/message";
import { RateLimitModel } from "@/server/models/rate-limit";
import { E2E } from "./env";
import { apiAs, loginAs } from "./helpers/auth";
import { resetDb } from "./helpers/db";
import { createReport, createUser } from "./helpers/factories";

test.beforeAll(async () => {
  await resetDb();
  await createUser({ email: "rana@e2e.test", fullName: "Rana Resident" });
  await createUser({ email: "other@e2e.test" });
  await createUser({ email: "flagger@e2e.test" });
  await createUser({ email: "admin@e2e.test", role: "admin" });
});

test.beforeEach(async () => {
  await RateLimitModel.deleteMany({});
});

test("the contact form is stored and handled on the admin Messages page", async ({ page }) => {
  await MessageModel.deleteMany({});
  await page.goto("/contact", { waitUntil: "networkidle" });
  await page.getByLabel("Your name").fill("Sami Saad");
  await page.getByLabel("Email").fill("sami@e2e.test");
  await page.getByLabel("Topic").selectOption("Feedback or suggestion");
  await page.getByLabel("Message").fill("The map is great, please add more cities.");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect.poll(() => MessageModel.countDocuments({ kind: "contact" })).toBe(1);

  await loginAs(page, "admin@e2e.test", "admin");
  await page.goto("/admin/messages", { waitUntil: "networkidle" });
  const item = page.getByRole("listitem").filter({ hasText: "The map is great" });
  await expect(item).toContainText("Feedback or suggestion");
  await expect(item).toContainText("sami@e2e.test");
  await item.getByRole("button", { name: "Mark handled" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Mark handled" }).click();
  await expect.poll(async () => (await MessageModel.findOne({ kind: "contact" }).lean())?.status).toBe("handled");
});

test("support APIs validate, rate limit, and are admin-only to read", async ({ request, playwright }) => {
  const contact = (data: object) => request.post("/api/contact", { data, headers: { "x-forwarded-for": "10.3.3.3" } });
  const valid = { name: "Sami", email: "sami@e2e.test", topic: "Other", message: "Hello there, a question." };
  expect((await contact({ ...valid, topic: "Made-up topic" })).status()).toBe(400);
  expect((await contact({ ...valid, message: "short" })).status()).toBe(400);
  for (let i = 0; i < 5; i++) expect((await contact(valid)).status()).toBe(201);
  expect((await contact(valid)).status()).toBe(429);

  expect((await request.get("/api/admin/messages")).status()).toBe(401);
  const resident = await apiAs(playwright, "other@e2e.test");
  expect((await resident.get("/api/admin/messages")).status()).toBe(403);
  const admin = await apiAs(playwright, "admin@e2e.test");
  const list = await admin.get("/api/admin/messages?status=open");
  expect(list.status()).toBe(200);
  expect(((await list.json()) as unknown[]).length).toBeGreaterThan(0);
  await Promise.all([resident.dispose(), admin.dispose()]);
});

test("a misuse report naming a public report flags it; repeats add to the count", async ({ request }) => {
  const { code } = await createReport({ title: "Doubtful report", status: "approved" });
  const misuse = (reportCode: string) =>
    request.post("/api/misuse-reports", {
      data: { type: "A report has a fake or wrong location", reportCode, description: "The pin is nowhere near the road." },
    });
  expect((await misuse(code.toLowerCase())).status()).toBe(201);
  expect((await misuse(code.replace("BE-", ""))).status()).toBe(201);
  const flag = await FlagModel.findOne({ reportCode: code }).lean();
  expect(flag).toMatchObject({ reason: "Wrong or fake location", count: 2, status: "open" });
  expect(await MessageModel.countDocuments({ kind: "misuse", reportCode: code })).toBe(2);

  // A pending report can't be flagged, but the message is still kept.
  const pending = await createReport();
  expect((await misuse(pending.code)).status()).toBe(201);
  expect(await FlagModel.countDocuments({ reportCode: pending.code })).toBe(0);
});

test("'Report this' on the report page flags it once per user", async ({ page, playwright }) => {
  const { code } = await createReport({ title: "Report to flag", status: "approved" });
  await page.goto(`/explore/${code}`, { waitUntil: "networkidle" });
  await expect(page.getByText("to report it.")).toBeVisible(); // guests are asked to log in

  await loginAs(page, "flagger@e2e.test", "resident");
  await page.goto(`/explore/${code}`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Report this" }).click();
  await page.getByRole("dialog").getByLabel("What is wrong?").selectOption("Photo shows faces, licence plates or private information");
  await page.getByRole("dialog").getByLabel("Details (optional)").fill("A face is visible.");
  await page.getByRole("dialog").getByRole("button", { name: "Send" }).click();
  await expect(page.getByText("Thank you. A moderator will look at it.")).toBeVisible();
  expect(await FlagModel.findOne({ reportCode: code }).lean()).toMatchObject({ count: 1, details: "A face is visible." });

  const flagger = await apiAs(playwright, "flagger@e2e.test");
  const twice = await flagger.post(`/api/reports/${code}/flags`, { data: { reason: "Other" } });
  expect(twice.status()).toBe(409);
  const other = await apiAs(playwright, "other@e2e.test");
  expect((await other.post(`/api/reports/${code}/flags`, { data: { reason: "Photo shows faces, licence plates or private information" } })).status()).toBe(201);
  expect((await FlagModel.findOne({ reportCode: code }).lean())?.count).toBe(2);

  // Only public reports, valid reasons, signed-in users.
  const pending = await createReport();
  expect((await other.post(`/api/reports/${pending.code}/flags`, { data: { reason: "Other" } })).status()).toBe(404);
  expect((await other.post(`/api/reports/${code}/flags`, { data: { reason: "Bad" } })).status()).toBe(400);
  expect((await playwright.request.newContext({ baseURL: E2E.baseURL }).then((g) => g.post(`/api/reports/${code}/flags`, { data: { reason: "Other" } }))).status()).toBe(401);
  await Promise.all([flagger.dispose(), other.dispose()]);
});
