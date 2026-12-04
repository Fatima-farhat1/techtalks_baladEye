/** TB-71: report filtering by category and status. */
import { expect, test } from "@playwright/test";
import { apiAs } from "./helpers/auth";
import { resetDb } from "./helpers/db";
import { createReport, createUser } from "./helpers/factories";

const PUBLIC = ["Approved pothole", "Working streetlight", "Waiting garbage", "Resolved pothole"];
const HIDDEN = ["Pending pothole", "Reviewing garbage", "Rejected pothole"];
let pendingId: string;
let approvedId: string;

test.beforeAll(async () => {
  await resetDb();
  const me = await createUser({ email: "reporter@e2e.test", fullName: "Rita Reporter" });
  const mine = { reporter: { id: me.id, name: me.name } };

  approvedId = (await createReport({ ...mine, title: "Approved pothole", status: "approved", photo: true })).code;
  await createReport({ ...mine, title: "Working streetlight", status: "in_progress", category: "streetlight", city: "Tripoli" });
  await createReport({ ...mine, title: "Waiting garbage", status: "in_progress", category: "garbage", evidence: "pending" });
  await createReport({ title: "Resolved pothole", status: "resolved", evidence: "approved" });
  pendingId = (await createReport({ ...mine, title: "Pending pothole", photo: true })).code;
  await createReport({ title: "Reviewing garbage", status: "under_review", category: "garbage" });
  await createReport({ title: "Rejected pothole", status: "rejected" });
});

const titles = (reports: { title: string }[]) => reports.map((r) => r.title).sort();

test("public API filters by status, category and both", async ({ request }) => {
  const get = async (query: string) => {
    const response = await request.get(`/api/public/reports${query}`);
    expect(response.status(), query).toBe(200);
    return titles(await response.json());
  };
  expect(await get("")).toEqual([...PUBLIC].sort());
  expect(await get("?status=approved")).toEqual(["Approved pothole"]);
  expect(await get("?status=in_progress")).toEqual(["Working streetlight"]);
  expect(await get("?status=waiting_confirmation")).toEqual(["Waiting garbage"]);
  expect(await get("?status=approved,resolved")).toEqual(["Approved pothole", "Resolved pothole"]);
  expect(await get("?category=pothole")).toEqual(["Approved pothole", "Resolved pothole"]);
  expect(await get("?category=potholes")).toEqual(["Approved pothole", "Resolved pothole"]);
  expect(await get("?category=garbage&category=broken_streetlights")).toEqual(["Waiting garbage", "Working streetlight"]);
  expect(await get("?category=pothole&status=resolved")).toEqual(["Resolved pothole"]);
  expect(await get("?category=water")).toEqual([]);
});

test("public API rejects unknown and non-public filters", async ({ request }) => {
  for (const query of ["status=pending", "status=rejected", "status=approved,under_review", "status=nope", "category=aliens"]) {
    const response = await request.get(`/api/public/reports?${query}`);
    expect(response.status(), query).toBe(400);
    expect((await response.json()).message).toContain("Unknown");
  }
});

test("public API never exposes private reports or people", async ({ request }) => {
  const body = await (await request.get("/api/public/reports")).text();
  expect(body).not.toContain("Private Person");
  expect(body).not.toContain("Rita Reporter");
  expect(body).not.toContain("repairEvidence");
  expect((await request.get(`/api/public/reports/${pendingId}`)).status()).toBe(404);
  expect((await request.get(`/api/public/reports/${approvedId}`)).status()).toBe(200);
  expect((await request.get(`/api/reports/${pendingId}/photo`)).status()).toBe(404);
});

test("a resident filters their own reports", async ({ playwright, request }) => {
  const resident = await apiAs(playwright, "reporter@e2e.test");
  const get = async (query: string) => titles(await (await resident.get(`/api/reports/mine${query}`)).json());
  expect(await get("")).toHaveLength(4);
  expect(await get("?status=pending")).toEqual(["Pending pothole"]);
  expect(await get("?status=in_progress")).toEqual(["Working streetlight"]);
  expect(await get("?status=waiting_confirmation")).toEqual(["Waiting garbage"]);
  expect(await get("?category=pothole&status=approved,pending")).toEqual(["Approved pothole", "Pending pothole"]);
  expect((await resident.get("/api/reports/mine?status=nope")).status()).toBe(400);
  expect((await request.get("/api/reports/mine")).status()).toBe(401);
});

test("the explore page filters database reports and shows their photos", async ({ page }) => {
  await page.goto("/explore", { waitUntil: "networkidle" });
  const shows = async (visible: string[]) => {
    for (const title of [...PUBLIC, ...HIDDEN]) {
      const found = page.getByText(title, { exact: true });
      if (visible.includes(title)) await expect(found.first(), title).toBeVisible();
      else await expect(found, title).toHaveCount(0);
    }
  };
  await shows(PUBLIC);

  await page.locator("#filter-category").selectOption("pothole");
  await shows(["Approved pothole", "Resolved pothole"]);
  await page.locator("#filter-status").selectOption("resolved");
  await shows(["Resolved pothole"]);
  await page.locator("#filter-category").selectOption("all");
  await page.locator("#filter-status").selectOption("in_progress");
  await shows(["Working streetlight", "Waiting garbage"]);
  await page.locator("#filter-status").selectOption("all");
  await page.locator("#filter-city").selectOption("Tripoli");
  await shows(["Working streetlight"]);

  await page.goto(`/explore/${approvedId}`);
  await expect(page.getByRole("heading", { name: "Approved pothole" })).toBeVisible();
  const photo = page.getByRole("img", { name: "Approved pothole" });
  await expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);

  const hidden = await page.goto(`/explore/${pendingId}`);
  await expect(page.getByText("Pending pothole")).toHaveCount(0);
  expect([200, 404]).toContain(hidden!.status());
});

// The home page reads the reports on the server (main's HomeHero) and sends them with the page.
test("the home page map loads only public reports from the database", async ({ request }) => {
  const html = await (await request.get("/")).text();
  for (const title of PUBLIC) expect(html).toContain(title);
  for (const title of HIDDEN) expect(html).not.toContain(title);
});
