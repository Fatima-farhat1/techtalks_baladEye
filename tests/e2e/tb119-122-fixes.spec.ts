/**
 * TB-119 resident sees before/after repair photos, TB-120 the municipality hears the repair is
 * confirmed, TB-121 only admins delete, TB-122 stat card numbers are centred on one line.
 */
import { expect, test } from "@playwright/test";
import { NotificationModel } from "@/server/models/notification";
import { apiAs, loginAs } from "./helpers/auth";
import { resetDb } from "./helpers/db";
import { createReport, createUser } from "./helpers/factories";

test.beforeAll(async () => {
  await resetDb();
  await createUser({ email: "admin@e2e.test", role: "admin" });
  await createUser({ email: "beirut@e2e.test", role: "municipality", municipalityId: "m-beirut" });
});

test("TB-119: the resident sees the before and after photos, both loading", async ({ page }) => {
  const owner = await createUser({ email: "owner@e2e.test" });
  const report = await createReport({ reporter: owner, status: "in_progress", evidence: "pending", photo: true, title: "Cracked road" });
  await loginAs(page, "owner@e2e.test", "resident");
  await page.goto(`/report/${report.code}`);
  const before = page.getByRole("img", { name: "Before the repair" });
  const after = page.getByRole("img", { name: "After the repair" });
  await expect(before).toBeVisible();
  await expect(after).toBeVisible();
  for (const img of [before, after]) {
    await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);
  }
});

test("TB-119: the rating panel shows before and after so the resident can rate the fix", async ({ page }) => {
  const owner = await createUser({ email: "rater@e2e.test" });
  const report = await createReport({ reporter: owner, status: "resolved", evidence: "approved", photo: true, title: "Fixed lamp" });
  await loginAs(page, "rater@e2e.test", "resident");
  await page.goto(`/report/${report.code}`);
  const panel = page.getByTestId("before-after");
  await expect(panel).toBeVisible();
  for (const name of ["Before the repair", "After the repair"]) {
    const img = panel.getByRole("img", { name });
    await expect(img).toBeVisible();
    await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);
  }
  await expect(page.getByRole("radiogroup", { name: "Your rating" })).toBeVisible();
});

test("TB-120: approving evidence notifies the assigned municipality only", async ({ playwright }) => {
  const admin = await apiAs(playwright, "admin@e2e.test");
  const beirut = await apiAs(playwright, "beirut@e2e.test");
  const report = await createReport({ status: "in_progress", evidence: "pending" }); // assigned to m-beirut
  expect((await admin.post(`/api/admin/evidence/${report.code}/approve`)).status()).toBe(200);
  const { items } = (await (await beirut.get("/api/notifications")).json()) as { items: { type: string; code: string; text: string; link: string }[] };
  expect(items.find((i) => i.type === "repair_confirmed")).toMatchObject({
    code: report.code,
    text: "Repair confirmed and marked as repaired",
    link: `/municipality/reports/${report.code}`,
  });
  expect(await NotificationModel.countDocuments({ type: "repair_confirmed" })).toBe(1);
});

test("TB-121: a resident cannot delete a report, an admin can", async ({ playwright }) => {
  await createUser({ email: "res@e2e.test" });
  const resident = await apiAs(playwright, "res@e2e.test");
  const admin = await apiAs(playwright, "admin@e2e.test");
  const report = await createReport({ status: "approved" });
  expect((await resident.delete(`/api/admin/reports/${report.code}`)).status()).toBe(403);
  expect((await admin.delete(`/api/admin/reports/${report.code}`)).status()).toBe(200);
});

test("TB-122: card numbers are centred on a single line", async ({ page }) => {
  await createUser({ email: "cards@e2e.test" });
  await loginAs(page, "cards@e2e.test", "resident");
  await page.goto("/dashboard");
  const numbers = page.locator("p.text-3xl");
  await expect(numbers.first()).toBeVisible();
  for (const n of await numbers.all()) {
    const m = await n.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const p = el.parentElement!.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return { centreOffset: Math.abs(r.left + r.width / 2 - (p.left + p.width / 2)), oneLine: r.height <= parseFloat(cs.lineHeight) * 1.5, align: cs.textAlign };
    });
    expect(m.centreOffset).toBeLessThan(2);
    expect(m.oneLine).toBe(true);
    expect(m.align).toBe("center");
  }
});

test("perf: a sized photo is smaller, valid, and never widens access", async ({ playwright }) => {
  const admin = await apiAs(playwright, "admin@e2e.test");
  const anon = await playwright.request.newContext({ baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3417" });
  const pub = await createReport({ status: "approved", photo: true });
  const full = await anon.get(`/api/reports/${pub.code}/photo`);
  const small = await anon.get(`/api/reports/${pub.code}/photo?w=160`);
  expect(full.status()).toBe(200);
  expect(small.status()).toBe(200);
  expect(small.headers()["content-type"]).toBe("image/jpeg");
  expect((await small.body()).length).toBeLessThanOrEqual((await full.body()).length);
  // Unknown widths fall back to the full photo; private photos stay private.
  expect((await anon.get(`/api/reports/${pub.code}/photo?w=7`)).headers()["content-length"]).toBe(full.headers()["content-length"]);
  const hidden = await createReport({ status: "pending", photo: true });
  expect((await anon.get(`/api/reports/${hidden.code}/photo?w=160`)).status()).toBe(404);
  expect((await admin.get(`/api/reports/${hidden.code}/photo?w=160`)).status()).toBe(200);
  await anon.dispose();
});

test("TB-122: card numbers sit on one line across a row, even when a label wraps", async ({ page }) => {
  await createUser({ email: "rows@e2e.test" });
  for (const width of [1280, 1000, 760]) {
    await page.setViewportSize({ width, height: 900 });
    await loginAs(page, "rows@e2e.test", "resident");
    await page.goto("/dashboard");
    await expect(page.locator("p.text-3xl").first()).toBeVisible();
    const rows = await page.locator("p.text-3xl").evaluateAll((els) => {
      const byRow = new Map<number, number[]>();
      for (const el of els) {
        const card = el.parentElement!.getBoundingClientRect();
        const bottom = Math.round(el.getBoundingClientRect().bottom - card.top);
        const row = Math.round(card.top);
        byRow.set(row, [...(byRow.get(row) ?? []), bottom]);
      }
      return [...byRow.values()];
    });
    for (const bottoms of rows) expect(new Set(bottoms).size, `width ${width}: ${bottoms}`).toBe(1);
  }
});

test("TB-122: admin home cards keep their numbers on one line too", async ({ page }) => {
  await loginAs(page, "admin@e2e.test", "admin");
  await page.setViewportSize({ width: 1100, height: 900 });
  await page.goto("/admin");
  const numbers = page.locator('ul > li p[class*="text-[28px]"]');
  await expect(numbers.first()).toBeVisible();
  const tops = await numbers.evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().bottom - el.parentElement!.getBoundingClientRect().top)));
  expect(new Set(tops).size).toBe(1);
});
