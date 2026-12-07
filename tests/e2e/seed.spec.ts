/**
 * `npm run seed -- --demo` produces a database the app works with; `--admin <email>` invites the
 * first admin (Google sign-in only); every run removes passwords left from before.
 */
import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";
import { FlagModel } from "@/server/models/flag";
import { NotificationModel } from "@/server/models/notification";
import { ReportModel } from "@/server/models/report";
import { UserModel } from "@/server/models/user";
import { googleSignIn } from "./helpers/auth";
import { countPhotos, resetDb } from "./helpers/db";
import { E2E } from "./env";

const seed = (...args: string[]) =>
  execFileSync(process.execPath, ["--import", "tsx", "scripts/seed.ts", ...args], {
    env: { ...process.env, MONGODB_URI: E2E.mongoUri },
    stdio: "pipe",
  }).toString();

test.beforeAll(resetDb);

test("seeds accounts and demo data that the screens can show", async ({ page }) => {
  // Left over from before Google sign-in: a password hash and the old demo admin on a real domain.
  await UserModel.collection.insertMany([
    { email: "old@e2e.test", fullName: "Old Account", role: "resident", passwordHash: "$2b$10$oldBcryptHashFromBefore" },
    { email: "taken@admin.com", fullName: "Admin User", role: "admin", passwordHash: "$2b$10$anotherOldBcryptHash" },
  ]);
  const out = seed("--demo", "--admin", "Boss@Gmail.test");
  expect(out).toContain("boss@gmail.test (admin: sign in with this Google account)");
  expect(out).toContain("admin@baladeye.test (admin, demo data only: cannot sign in)");
  expect(await UserModel.collection.countDocuments({ passwordHash: { $exists: true } })).toBe(0);
  expect(await UserModel.exists({ email: "taken@admin.com" })).toBeNull();

  expect(await UserModel.countDocuments()).toBe(5);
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
  expect(await UserModel.countDocuments()).toBe(5);

  // The invited admin signs in with Google, picks a username and reaches the console.
  expect(await googleSignIn(page.request, "boss@gmail.test")).toBe("/welcome");
  await page.goto("/welcome", { waitUntil: "networkidle" });
  await page.getByLabel("Username", { exact: true }).fill("the_boss");
  await page.getByLabel("Username in Arabic").fill("الرئيس");
  await page.getByLabel("Password", { exact: true }).fill("Secret123");
  await page.getByLabel("Confirm password").fill("Secret123");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page).toHaveURL("/admin");
  for (const path of ["/admin/reviews", "/admin/assignments", "/admin/evidence", "/admin/flagged"]) {
    const response = await page.goto(path, { waitUntil: "networkidle" });
    expect(response?.status(), path).toBe(200);
    await expect(page.getByRole("listitem").filter({ hasText: /BE-\d+|flag/i }).first(), path).toBeVisible();
  }

  // Demo data belongs to the demo resident (a .test address: only the fake Google can sign in as it).
  // Seeded accounts have no password yet, so the first sign-in sets one.
  await page.context().clearCookies();
  expect(await googleSignIn(page.request, "resident@baladeye.test")).toBe("/welcome");
  await page.goto("/welcome", { waitUntil: "networkidle" });
  if (!(await page.getByLabel("Username in Arabic").inputValue())) await page.getByLabel("Username in Arabic").fill("ساكن_تجريبي");
  await page.getByLabel("Password", { exact: true }).fill("Secret123");
  await page.getByLabel("Confirm password").fill("Secret123");
  if (await page.getByLabel(/I agree to the/).count()) await page.getByLabel(/I agree to the/).check();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page).toHaveURL("/dashboard");
  await page.goto("/my-reports", { waitUntil: "networkidle" });
  await expect(page.getByText(/#BE-\d+/).first()).toBeVisible();
  await page.getByRole("button", { name: "Notifications" }).first().click();
  await expect(page.getByRole("menu").getByText(/#BE-\d+/).first()).toBeVisible();
});
