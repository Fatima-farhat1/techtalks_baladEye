/** Every resident and admin may rate a resolved repair: one rating each, which they can change. */
import { expect, test, type APIRequestContext } from "@playwright/test";
import { RatingModel } from "@/server/models/rating";
import { ReportModel } from "@/server/models/report";
import { migrateLegacyRatings } from "@/server/services/rating";
import { apiAs, loginAs } from "./helpers/auth";
import { resetDb } from "./helpers/db";
import { createReport, createUser } from "./helpers/factories";

let owner: APIRequestContext;
let other: APIRequestContext;
let admin: APIRequestContext;
let crew: APIRequestContext;
let me: { id: string; name: string };
let others: { id: string; name: string };

test.beforeAll(async ({ playwright }) => {
  await resetDb();
  me = await createUser({ email: "reporter@e2e.test", fullName: "Rita Reporter" });
  others = await createUser({ email: "other@e2e.test", fullName: "Omar Other" });
  await createUser({ email: "admin@e2e.test", role: "admin" });
  await createUser({ email: "municipality@e2e.test", role: "municipality", municipalityId: "m-beirut" });
  owner = await apiAs(playwright, "reporter@e2e.test");
  other = await apiAs(playwright, "other@e2e.test");
  admin = await apiAs(playwright, "admin@e2e.test");
  crew = await apiAs(playwright, "municipality@e2e.test");
});

const resolved = () =>
  createReport({ status: "resolved", evidence: "approved", reporter: { id: me.id, name: me.name } });
const put = (api: APIRequestContext, code: string, stars: number, comment?: string) =>
  api.put(`/api/reports/${code}/rating`, { data: { stars, comment } });
const summaryOf = async (api: APIRequestContext, code: string) =>
  (await api.get(`/api/reports/${code}/ratings`)).json();

test("every resident and an admin can rate", async ({ request }) => {
  const { code } = await resolved();
  expect((await put(owner, code, 5)).status()).toBe(200);
  expect((await put(other, code, 3)).status()).toBe(200);
  expect((await put(admin, code, 4)).status()).toBe(200);

  expect(await summaryOf(request, code)).toMatchObject({ average: 4, count: 3, mine: null });
  for (const [api, stars] of [[owner, 5], [other, 3], [admin, 4]] as const) {
    expect((await summaryOf(api, code)).mine).toMatchObject({ stars });
  }
});

test("a rating can be changed and still counts once", async () => {
  const { code } = await resolved();
  const post = (stars: number, comment?: string) => other.post(`/api/reports/${code}/rating`, { data: { stars, comment } });
  expect((await post(2, "Poor.")).status()).toBe(201);
  expect((await post(5)).status()).toBe(200);

  const summary = await summaryOf(other, code);
  expect(summary).toMatchObject({ average: 5, count: 1, recent: [] });
  expect(summary.mine.comment).toBeUndefined();
});

test("municipality staff cannot rate", async () => {
  const { code } = await resolved();
  expect((await put(crew, code, 5)).status()).toBe(403);
  expect((await crew.get(`/api/reports/${code}/rating`)).status()).toBe(403);
});

test("unfinished or private reports are refused", async () => {
  const unfinished = await createReport({ status: "in_progress", reporter: { id: me.id, name: me.name } });
  expect((await put(other, unfinished.code, 5)).status()).toBe(409);

  const pending = await createReport({ reporter: { id: me.id, name: me.name } });
  expect((await other.get(`/api/reports/${pending.code}/rating`)).status()).toBe(404);
  expect((await put(other, pending.code, 5)).status()).toBe(404);
});

test("simultaneous ratings by one user leave one rating", async () => {
  const { code } = await resolved();
  const statuses = (await Promise.all([1, 2, 3, 4, 5].map((stars) => put(other, code, stars)))).map((r) => r.status());
  expect(statuses).toEqual([200, 200, 200, 200, 200]);
  expect(await RatingModel.countDocuments({ reportCode: code })).toBe(1);
});

test("deleting a report deletes its ratings", async () => {
  const { code } = await resolved();
  expect((await put(other, code, 4)).status()).toBe(200);
  expect((await admin.delete(`/api/admin/reports/${code}`)).status()).toBe(200);
  expect(await RatingModel.countDocuments({ reportCode: code })).toBe(0);
});

test("legacy ratings are migrated once", async ({ request }) => {
  const { code } = await resolved();
  await ReportModel.collection.updateOne(
    { code },
    { $set: { rating: { stars: 4, comment: "Old", by: me.id, at: new Date("2026-12-01") } } },
  );
  expect(await migrateLegacyRatings()).toBe(1);
  expect(await summaryOf(request, code)).toMatchObject({ count: 1, average: 4, recent: [{ comment: "Old" }] });
  expect(await migrateLegacyRatings()).toBe(0);
  expect((await summaryOf(request, code)).count).toBe(1);
});

test("the summary never names who rated", async ({ request }) => {
  const { code } = await resolved();
  await put(owner, code, 5, "Great.");
  await put(other, code, 4, "Good.");
  const text = JSON.stringify(await summaryOf(request, code));
  expect(text).not.toMatch(new RegExp(`${me.id}|${others.id}|Rita|Omar|reporter@|other@`));
});

test("an admin rates from the report page", async ({ page }) => {
  const { code } = await resolved();
  await loginAs(page, "admin@e2e.test", "admin");
  await page.goto(`/explore/${code}`, { waitUntil: "networkidle" });
  await page.getByRole("radio", { name: "4 stars" }).click();
  await page.getByRole("button", { name: "Submit rating" }).click();
  await expect(page.getByText("Thanks, your rating was saved.")).toBeVisible();
});

test("municipality staff see that only residents can rate", async ({ page }) => {
  const { code } = await resolved();
  await loginAs(page, "municipality@e2e.test", "municipality");
  await page.goto(`/explore/${code}`, { waitUntil: "networkidle" });
  await expect(page.getByText("Only residents can rate a repair.")).toBeVisible();
  await expect(page.getByRole("radio", { name: "5 stars" })).toHaveCount(0);
});

test("an old rating shows before anyone has run the migration", async ({ request }) => {
  const { code } = await resolved();
  await ReportModel.collection.updateOne(
    { code },
    { $set: { rating: { stars: 4, comment: "Before", by: me.id, at: new Date("2026-12-01") } } },
  );
  expect(await summaryOf(request, code)).toMatchObject({ count: 1, average: 4, recent: [{ comment: "Before" }] });
  expect(await (await owner.get(`/api/reports/${code}/rating`)).json()).toMatchObject({ rating: { stars: 4 } });
});
