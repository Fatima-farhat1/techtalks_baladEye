/** TB-38: the admin console works against the real backend. */
import { expect, test, type Page } from "@playwright/test";
import { FlagModel } from "@/server/models/flag";
import { ReportModel } from "@/server/models/report";
import { apiAs, loginAs } from "./helpers/auth";
import { resetDb } from "./helpers/db";
import { createReport, createUser, PASSWORD } from "./helpers/factories";

const ids: Record<string, string> = {};
const flags: Record<string, string> = {};

test.beforeAll(async () => {
  await resetDb();
  await createUser({ email: "admin@e2e.test", role: "admin", fullName: "Admin Tester" });
  await createUser({ email: "resident@e2e.test" });
  const seed: Array<[string, Parameters<typeof createReport>[0]]> = [
    ["Queue approve", { photo: true }],
    ["Queue reject", {}],
    ["Queue conflict", {}],
    ["Queue expired", {}],
    ["Assign me", { status: "approved" }],
    ["Evidence good", { status: "in_progress", evidence: "pending", photo: true }],
    ["Evidence bad", { status: "in_progress", evidence: "pending" }],
    ["Flag keep", { status: "approved" }],
    ["Flag remove", { status: "approved" }],
    ["Flag stale", { status: "under_review" }],
  ];
  for (const [title, input] of seed) ids[title] = (await createReport({ ...input, title })).code;
  for (const title of ["Flag keep", "Flag remove", "Flag stale"]) {
    const flag = await FlagModel.create({ reportCode: ids[title], reason: "Wrong location", details: `About ${title}` });
    flags[title] = flag._id.toString();
  }
});

const stored = (title: string) => ReportModel.findOne({ code: ids[title] }).orFail().lean();
const asAdmin = (page: Page) => loginAs(page, "admin@e2e.test", "admin");
const open = (page: Page, path: string) => page.goto(path, { waitUntil: "networkidle" });
const dialog = (page: Page) => page.getByRole("dialog");
const click = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();

test("guests and residents get no admin page and no private data", async ({ playwright, request }) => {
  const resident = await apiAs(playwright, "resident@e2e.test");
  const pages = [
    "/admin",
    "/admin/reviews",
    `/admin/reviews/${ids["Queue approve"]}`,
    "/admin/assignments",
    "/admin/evidence",
    `/admin/evidence/${ids["Evidence good"]}`,
    "/admin/flagged",
  ];
  for (const api of [request, resident]) {
    for (const path of pages) {
      const response = await api.get(path, { maxRedirects: 0 });
      const body = await response.text();
      expect(body, path).not.toContain("Private Person");
      expect(body, path).not.toContain("Queue approve");
      expect(response.status(), path).toBe(307);
      expect(response.headers()["location"], path).toBe("/login");
    }
  }
});

test("the console shows database counts", async ({ page }) => {
  await asAdmin(page);
  await expect(page.getByRole("navigation", { name: "Admin" }).getByRole("link", { name: /Review Queue/ })).toContainText("5");
  await expect(page.getByRole("navigation", { name: "Admin" }).getByRole("link", { name: /Completion Requests/ })).toContainText("2");
});

test("approving publishes the report and survives a reload", async ({ page }) => {
  await asAdmin(page);
  await open(page, `/admin/reviews/${ids["Queue approve"]}`);
  await expect(page.getByText("Private Person").first()).toBeVisible();
  await click(page, "Approve");
  await dialog(page).getByRole("button", { name: "Approve report" }).click();
  await expect(page.getByText("Report approved and published on the public map.")).toBeVisible();

  await page.reload({ waitUntil: "networkidle" });
  await expect(page.getByRole("button", { name: "Approve", exact: true })).toHaveCount(0);
  expect((await stored("Queue approve")).history.at(-1)).toMatchObject({ by: { name: "Admin Tester" } });
  await open(page, "/explore");
  await expect(page.getByText("Queue approve", { exact: true }).first()).toBeVisible();
});

test("rejecting requires a reason, and a message for Other", async ({ page }) => {
  await asAdmin(page);
  await open(page, `/admin/reviews/${ids["Queue reject"]}`);
  await click(page, "Reject");
  await dialog(page).getByLabel(/Rejection reason/).selectOption("Other");
  await dialog(page).getByRole("button", { name: "Confirm rejection" }).click();
  await expect(dialog(page).getByText("Explain the reason when you choose")).toBeVisible();
  await dialog(page).getByLabel(/Message to reporter/).fill("Outside our remit.");
  await dialog(page).getByRole("button", { name: "Confirm rejection" }).click();
  await expect(page.getByText("Report rejected. The reporter will see the reason.")).toBeVisible();

  expect(await stored("Queue reject")).toMatchObject({
    status: "rejected",
    rejection: { reason: "Other", message: "Outside our remit." },
  });
});

test("a decision made elsewhere is reported, not overwritten", async ({ page, playwright }) => {
  await asAdmin(page);
  await open(page, `/admin/reviews/${ids["Queue conflict"]}`);
  const other = await apiAs(playwright, "admin@e2e.test");
  await other.post(`/api/admin/reports/${ids["Queue conflict"]}/reject`, { data: { reason: "Duplicate report" } });

  await click(page, "Approve");
  await dialog(page).getByRole("button", { name: "Approve report" }).click();
  await expect(dialog(page).getByText("already reviewed by someone else")).toBeVisible();
  expect((await stored("Queue conflict")).status).toBe("rejected");
});

test("an expired session cannot change anything", async ({ page, context }) => {
  await asAdmin(page);
  await open(page, `/admin/reviews/${ids["Queue expired"]}`);
  await context.clearCookies();
  await click(page, "Approve");
  await dialog(page).getByRole("button", { name: "Approve report" }).click();
  await expect(dialog(page).getByText("Your session has expired. Log in again.")).toBeVisible();
  expect((await stored("Queue expired")).status).toBe("pending");
});

test("assigning sends the report to the chosen municipality", async ({ page }) => {
  await asAdmin(page);
  await open(page, "/admin/assignments");
  const row = page.getByRole("listitem").filter({ hasText: "Assign me" });
  await row.getByRole("combobox").selectOption("m-tripoli");
  await row.getByRole("button", { name: "Assign" }).click();
  await expect(page.getByText("Assigned to Tripoli Municipality. The report is now In Progress.")).toBeVisible();

  await open(page, "/admin/assignments?tab=assigned");
  await expect(page.getByRole("listitem").filter({ hasText: "Assign me" })).toContainText("Tripoli Municipality");
  expect(await stored("Assign me")).toMatchObject({ status: "in_progress", assignment: { municipalityId: "m-tripoli" } });
});

test("approving evidence resolves the report", async ({ page }) => {
  await asAdmin(page);
  await open(page, "/admin/evidence");
  await expect(page.getByRole("listitem").filter({ hasText: "Evidence good" })).toBeVisible();

  await open(page, `/admin/evidence/${ids["Evidence good"]}`);
  // This evidence has no location, so no distance is claimed.
  await expect(page.getByText("from report pin")).toHaveCount(0);
  await expect(page.getByText("from the report pin")).toHaveCount(0);
  for (const image of await page.locator('img[src^="/api/reports/"]').all()) {
    await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  }
  await expect(page.locator('img[src^="/api/reports/"]')).toHaveCount(2);

  await click(page, "Approve Evidence");
  await dialog(page).getByRole("button", { name: "Approve Evidence" }).click();
  await expect(page.getByText("Evidence approved. The report is now Resolved.")).toBeVisible();
  expect((await stored("Evidence good")).status).toBe("resolved");
});

test("rejecting evidence keeps the report in progress", async ({ page }) => {
  await asAdmin(page);
  await open(page, `/admin/evidence/${ids["Evidence bad"]}`);
  await click(page, "Reject Evidence");
  await dialog(page).getByLabel(/Rejection reason/).selectOption("Repair looks incomplete");
  await dialog(page).getByRole("button", { name: "Confirm rejection" }).click();
  await expect(page.getByText("The report stays In Progress until new evidence is approved.")).toBeVisible();
  expect(await stored("Evidence bad")).toMatchObject({ status: "in_progress", evidence: { status: "rejected" } });
});

test("flags can be dismissed or lead to unpublishing", async ({ page, request }) => {
  await asAdmin(page);
  await open(page, "/admin/flagged");
  const row = (title: string) => page.getByRole("listitem").filter({ hasText: `About ${title}` });

  await row("Flag keep").getByRole("button", { name: "Dismiss flag" }).click();
  await dialog(page).getByRole("button", { name: "Dismiss flag" }).click();
  await expect(page.getByText("Flag dismissed. The report stays public.")).toBeVisible();
  await expect(row("Flag keep")).toHaveCount(0);

  await row("Flag remove").getByRole("button", { name: "Unpublish report" }).click();
  await dialog(page).getByRole("button", { name: "Unpublish report" }).click();
  await expect(page.getByText("Report unpublished and moved back to Under review.")).toBeVisible();

  expect((await stored("Flag keep")).status).toBe("approved");
  expect((await stored("Flag remove")).status).toBe("under_review");
  expect((await request.get(`/api/public/reports/${ids["Flag remove"]}`)).status()).toBe(404);

  await open(page, "/admin/flagged?tab=handled");
  await expect(row("Flag remove")).toContainText("Report unpublished by Admin Tester");
});

test("the flags API guards state and access", async ({ playwright, request }) => {
  const admin = await apiAs(playwright, "admin@e2e.test");
  const post = (id: string, action: string) => admin.post(`/api/admin/flags/${id}/${action}`, { data: {} });

  // The report is already under review: nothing to unpublish, and the flag stays open.
  expect((await post(flags["Flag stale"], "unpublish")).status()).toBe(409);
  const stillOpen = await (await admin.get("/api/admin/flags?status=open")).json();
  expect(stillOpen.map((f: { id: string }) => f.id)).toEqual([flags["Flag stale"]]);

  expect((await post(flags["Flag stale"], "dismiss")).status()).toBe(200);
  expect((await post(flags["Flag stale"], "dismiss")).status()).toBe(409);
  expect((await post("0123456789abcdef01234567", "dismiss")).status()).toBe(404);
  expect((await post("not-an-id", "dismiss")).status()).toBe(404);
  expect((await request.get("/api/admin/flags")).status()).toBe(401);
});

test("/admin/login accepts admins only", async ({ page, context }) => {
  const submit = async (email: string) => {
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
    await click(page, "Login");
  };
  await open(page, "/admin/login");
  await submit("resident@e2e.test");
  await expect(page.getByText("Email or password is incorrect.")).toBeVisible();
  expect((await context.cookies()).some((c) => c.name === "be_session")).toBe(false);

  await submit("admin@e2e.test");
  await expect.poll(async () => (await context.cookies()).some((c) => c.name === "be_session")).toBe(true);
});
