import { expect, test } from "@playwright/test";
import { RateLimitModel } from "@/server/models/rate-limit";
import { TranslationModel } from "@/server/models/translation";
import { E2E } from "./env";
import { loginAs } from "./helpers/auth";
import { resetDb } from "./helpers/db";
import { createUser } from "./helpers/factories";

test.beforeAll(async () => {
  await resetDb();
  await createUser({ email: "municipality-arabic@e2e.test", role: "municipality", municipalityId: "m-beirut" });
});

test.beforeEach(async ({ request }) => {
  await Promise.all([TranslationModel.deleteMany({}), RateLimitModel.deleteMany({})]);
  await request.post(`${E2E.deeplUrl}/reset`);
});

test("assigned sample reports translate only after Arabic is selected", async ({ page, request }) => {
  await loginAs(page, "municipality-arabic@e2e.test", "municipality");
  await expect(page.getByRole("heading", { name: "Assigned reports" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Streetlight out for three weeks at a dark corner" })).toBeVisible();
  expect((await (await request.get(`${E2E.deeplUrl}/calls`)).json()).calls).toEqual([]);

  const reportTranslationCalls: string[] = [];
  page.on("request", (r) => {
    if (r.url().endsWith("/api/reports/translations")) reportTranslationCalls.push(r.url());
  });
  await page.getByRole("button", { name: "عربي" }).click();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("heading", { name: "البلاغات المسندة" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "عربي: Streetlight out for three weeks at a dark corner" })).toBeVisible();
  const calls = ((await (await request.get(`${E2E.deeplUrl}/calls`)).json()) as { calls: string[][] }).calls.flat();
  expect(calls).toContain("Streetlight out for three weeks at a dark corner");
  expect(calls).not.toContain("Assigned reports");
  expect(reportTranslationCalls).toEqual([]);

  await page.getByRole("button", { name: "EN" }).click();
  await expect(page.getByRole("heading", { name: "Streetlight out for three weeks at a dark corner" })).toBeVisible();
});

test("sample report detail uses Arabic interface and translated report content", async ({ page }) => {
  await loginAs(page, "municipality-arabic@e2e.test", "municipality");
  await page.goto("/municipality/reports/1479", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "عربي" }).click();
  await expect(page.getByRole("heading", { name: "عربي: Streetlight out for three weeks at a dark corner" })).toBeVisible();
  await expect(page.getByText("تقدّم الإصلاح")).toBeVisible();
  await expect(page.getByText("دليل ما بعد الإصلاح")).toBeVisible();
  await expect(page.getByRole("button", { name: "تحديده قيد التنفيذ" })).toBeVisible();
});
