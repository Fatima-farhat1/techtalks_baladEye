/** `npm run seed -- --demo` produces a database the app works with. */
import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";
import { FlagModel } from "@/server/models/flag";
import { NotificationModel } from "@/server/models/notification";
import { ReportModel } from "@/server/models/report";
import { UserModel } from "@/server/models/user";
import { submitLogin } from "./helpers/auth";
import { countPhotos, resetDb } from "./helpers/db";
import { E2E } from "./env";

const seed = (...args: string[]) =>
  execFileSync(process.execPath, ["--import", "tsx", "scripts/seed.ts", ...args], {
    env: { ...process.env, MONGODB_URI: E2E.mongoUri, SEED_PASSWORD: "" },
    stdio: "pipe",
  }).toString();

test.beforeAll(resetDb);

test("seeds accounts and demo data that the screens can show", async ({ page }) => {
  expect(seed("--demo")).toContain("taken@admin.com (admin)");

  expect(await UserModel.countDocuments()).toBe(3);
  expect(await ReportModel.countDocuments()).toBeGreaterThan(30);
  expect(await FlagModel.countDocuments({ status: "open" })).toBe(3);
  expect(await countPhotos()).toBeGreaterThan(0);
  // Only the demo resident's reports have a real reporter to notify.
  const resident = await UserModel.findOne({ email: "resident@baladeye.test" }).orFail();
  expect(await NotificationModel.countDocuments({ userId: resident.id })).toBeGreaterThan(0);
  expect(await NotificationModel.countDocuments({ userId: { $ne: resident.id } })).toBe(0);

  // Running it again must not duplicate or wipe anything without --reset.
  expect(() => seed("--demo")).toThrow(/Reports already exist/);
  seed(); // accounts only: safe to repeat
  expect(await UserModel.countDocuments()).toBe(3);

  await submitLogin(page, "taken@admin.com", "password1");
  await expect(page).toHaveURL("/admin");
  for (const path of ["/admin/reviews", "/admin/assignments", "/admin/evidence", "/admin/flagged"]) {
    const response = await page.goto(path, { waitUntil: "networkidle" });
    expect(response?.status(), path).toBe(200);
    await expect(page.getByRole("listitem").filter({ hasText: /BE-\d+|flag/i }).first(), path).toBeVisible();
  }

  await submitLogin(page, "resident@baladeye.test", "password1");
  await expect(page).toHaveURL("/dashboard");
  await page.goto("/my-reports", { waitUntil: "networkidle" });
  await expect(page.getByText(/#BE-\d+/).first()).toBeVisible();
  await page.getByRole("button", { name: "Notifications" }).first().click();
  await expect(page.getByRole("menu").getByText(/#BE-\d+/).first()).toBeVisible();
});
