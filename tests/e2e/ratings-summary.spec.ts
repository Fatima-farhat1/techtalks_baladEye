/** main's RatingPanel on the database: public summary + PUT, with the TB-85/86 rules. */
import { expect, test, type APIRequestContext } from "@playwright/test";
import { apiAs, loginAs } from "./helpers/auth";
import { resetDb } from "./helpers/db";
import { createReport, createUser } from "./helpers/factories";

let owner: APIRequestContext;
let other: APIRequestContext;
let me: { id: string; name: string };

test.beforeAll(async ({ playwright }) => {
  await resetDb();
  me = await createUser({ email: "reporter@e2e.test", fullName: "Rita Reporter" });
  await createUser({ email: "other@e2e.test" });
  owner = await apiAs(playwright, "reporter@e2e.test");
  other = await apiAs(playwright, "other@e2e.test");
});

const resolved = (title?: string) =>
  createReport({ title, status: "resolved", evidence: "approved", reporter: { id: me.id, name: me.name } });

test("summary before and after the reporter rates, without saying who rated", async ({ request }) => {
  const { code } = await resolved();
  expect(await (await request.get(`/api/reports/${code}/ratings`)).json()).toEqual({ average: 0, count: 0, mine: null, recent: [] });

  const put = await owner.put(`/api/reports/${code}/rating`, { data: { stars: 4, comment: "Quick and tidy." } });
  expect(put.status()).toBe(200);
  const mine = await put.json();
  expect(mine).toMatchObject({ average: 4, count: 1, mine: { stars: 4, comment: "Quick and tidy." } });

  const publicView = await (await request.get(`/api/reports/${code}/ratings`)).json();
  expect(publicView).toMatchObject({ average: 4, count: 1, mine: null, recent: [{ stars: 4, comment: "Quick and tidy." }] });
  expect(JSON.stringify(publicView)).not.toMatch(new RegExp(`${me.id}|Rita|reporter@`));
  expect((await (await other.get(`/api/reports/${code}/ratings`)).json()).mine).toBeNull();
});

test("PUT: residents, eligible reports only, and it can be changed", async () => {
  const { code } = await resolved();
  expect((await other.put(`/api/reports/${code}/rating`, { data: { stars: 5 } })).status()).toBe(200);
  expect((await owner.put(`/api/reports/${code}/rating`, { data: { stars: 9 } })).status()).toBe(400);
  expect((await owner.put(`/api/reports/${code}/rating`, { data: { stars: 2 } })).status()).toBe(200);
  const again = await owner.put(`/api/reports/${code}/rating`, { data: { stars: 5 } });
  expect(again.status()).toBe(200);
  expect((await again.json()).mine).toMatchObject({ stars: 5 });

  const unfinished = await createReport({ status: "in_progress", reporter: { id: me.id, name: me.name } });
  expect((await owner.put(`/api/reports/${unfinished.code}/rating`, { data: { stars: 5 } })).status()).toBe(409);
});

test("summaries exist only for public reports", async ({ request }) => {
  const pending = await createReport({ reporter: { id: me.id, name: me.name } });
  expect((await request.get(`/api/reports/${pending.code}/ratings`)).status()).toBe(404);
  expect((await owner.get(`/api/reports/${pending.code}/ratings`)).status()).toBe(404);
  expect((await request.get("/api/reports/BE-999999/ratings")).status()).toBe(404);
});

test("the reporter rates from the report page and the panel shows the database rating", async ({ page }) => {
  const { code } = await resolved("Fixed streetlight");
  await loginAs(page, "reporter@e2e.test", "resident");
  await page.goto(`/explore/${code}`, { waitUntil: "networkidle" });
  await expect(page.getByText("No ratings yet")).toBeVisible();

  await page.getByRole("radio", { name: "4 stars" }).click();
  await page.getByLabel("Comment (optional)").fill("Works again at night.");
  await page.getByRole("button", { name: "Submit rating" }).click();
  await expect(page.getByText("Thanks, your rating was saved.")).toBeVisible();
  await expect(page.getByText("4.0 · 1 rating")).toBeVisible();

  // It can be changed: the form comes back filled in.
  await page.reload({ waitUntil: "networkidle" });
  await expect(page.getByRole("radio", { name: "4 stars" })).toHaveAttribute("aria-checked", "true");
  await expect(page.getByLabel("Comment (optional)")).toHaveValue("Works again at night.");
  await page.getByRole("radio", { name: "2 stars" }).click();
  await page.getByRole("button", { name: "Update rating" }).click();
  await expect(page.getByText("Thanks, your rating was saved.")).toBeVisible();
  await expect(page.getByText("2.0 · 1 rating")).toBeVisible();

  // Stored in the database: a guest sees it too.
  await page.context().clearCookies();
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: "networkidle" });
  await expect(page.getByText("2.0 · 1 rating")).toBeVisible();
  await expect(page.getByText("Works again at night.")).toBeVisible();
});

test("another resident rates too", async ({ page }) => {
  const { code } = await resolved();
  expect((await owner.put(`/api/reports/${code}/rating`, { data: { stars: 4 } })).status()).toBe(200);
  await loginAs(page, "other@e2e.test", "resident");
  await page.goto(`/explore/${code}`, { waitUntil: "networkidle" });
  await page.getByRole("radio", { name: "2 stars" }).click();
  await page.getByRole("button", { name: "Submit rating" }).click();
  await expect(page.getByText("3.0 · 2 ratings")).toBeVisible();
});

test("a guest is asked to log in", async ({ page }) => {
  const { code } = await resolved();
  await page.goto(`/explore/${code}`, { waitUntil: "networkidle" });
  await expect(page.getByText("to rate this repair.")).toBeVisible();
});
