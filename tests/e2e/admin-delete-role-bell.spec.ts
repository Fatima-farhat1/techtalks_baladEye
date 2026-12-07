/**
 * Three admin/municipality fixes:
 *  1. An admin can delete a report (any status); its flags, notifications and photos go with it.
 *  2. An admin can change a staff member's role in place instead of removing and re-adding them.
 *  3. Municipality accounts see the notifications bell (the server already stored their items).
 */
import { expect, test } from "@playwright/test";
import mongoose from "mongoose";
import { FlagModel } from "@/server/models/flag";
import { NotificationModel } from "@/server/models/notification";
import { ReportModel } from "@/server/models/report";
import { UserModel } from "@/server/models/user";
import { apiAs, loginAs } from "./helpers/auth";
import { resetDb } from "./helpers/db";
import { createReport, createUser } from "./helpers/factories";

test.beforeAll(async () => {
  await resetDb();
  await createUser({ email: "admin@e2e.test", role: "admin" });
  await createUser({ email: "resident@e2e.test" });
  await createUser({ email: "crew@e2e.test", role: "municipality", municipalityId: "m-beirut" });
});

const photoCount = () => mongoose.connection.db!.collection("photos.files").countDocuments();

test("an admin deletes a report with its flags, notifications and photos", async ({ page, playwright }) => {
  const report = await createReport({ status: "in_progress", evidence: "pending", photo: true, title: "Delete me" });
  const resident = await apiAs(playwright, "resident@e2e.test");
  await ReportModel.updateOne({ code: report.code }, { $set: { status: "approved" } });
  expect((await resident.post(`/api/reports/${report.code}/flags`, { data: { reason: "Other" } })).status()).toBe(201);
  await ReportModel.updateOne({ code: report.code }, { $set: { status: "in_progress" } });
  expect(await FlagModel.countDocuments({ reportCode: report.code })).toBe(1);
  expect(await NotificationModel.countDocuments({ reportCode: report.code })).toBeGreaterThan(0);
  const photosBefore = await photoCount();

  // Only admins may delete.
  expect((await resident.delete(`/api/admin/reports/${report.code}`)).status()).toBe(403);

  await loginAs(page, "admin@e2e.test", "admin");
  await page.goto(`/admin/reviews/${report.code}`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Delete report" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete report" }).click();
  await expect(page.getByText("Report deleted.")).toBeVisible();
  await expect(page).toHaveURL("/admin/reviews");

  expect(await ReportModel.exists({ code: report.code })).toBeNull();
  expect(await FlagModel.countDocuments({ reportCode: report.code })).toBe(0);
  expect(await NotificationModel.countDocuments({ reportCode: report.code })).toBe(0);
  expect(await photoCount()).toBe(photosBefore - 2);

  // Gone: the API says so, and the public page is a 404.
  const admin = await apiAs(playwright, "admin@e2e.test");
  expect((await admin.delete(`/api/admin/reports/${report.code}`)).status()).toBe(404);
  expect((await admin.get(`/api/admin/reports/${report.code}`)).status()).toBe(404);

  // A pending report can be deleted too, through the API.
  const pending = await createReport();
  expect((await admin.delete(`/api/admin/reports/${pending.code}`)).status()).toBe(200);
  expect(await ReportModel.exists({ code: pending.code })).toBeNull();

  await resident.dispose();
  await admin.dispose();
});

test("an admin changes a staff member's role without removing them", async ({ page, playwright }) => {
  await createUser({ email: "second@e2e.test", role: "admin" });
  const crew = await apiAs(playwright, "crew@e2e.test");
  await loginAs(page, "admin@e2e.test", "admin");
  await page.goto("/admin/staff", { waitUntil: "networkidle" });

  const row = (email: string) => page.getByRole("listitem").filter({ hasText: email });
  const changeRole = async (email: string, role: "admin" | "municipality", municipality?: string) => {
    await row(email).getByRole("button", { name: "Change role" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("combobox", { name: "Role" }).selectOption(role);
    if (municipality) await dialog.getByRole("combobox", { name: "Municipality" }).selectOption(municipality);
    await dialog.getByRole("button", { name: "Save role" }).click();
    return dialog;
  };

  // Municipality staff -> another municipality.
  await changeRole("crew@e2e.test", "municipality", "m-tripoli");
  await expect(page.getByText("Role changed to municipality staff.")).toBeVisible();
  expect(await UserModel.findOne({ email: "crew@e2e.test" }).lean()).toMatchObject({ role: "municipality", municipalityId: "m-tripoli" });

  // Municipality staff -> admin: takes effect on their existing session at once.
  await changeRole("crew@e2e.test", "admin");
  await expect(page.getByText("Role changed to admin.")).toBeVisible();
  const promoted = await UserModel.findOne({ email: "crew@e2e.test" }).lean();
  expect(promoted).toMatchObject({ role: "admin" });
  expect(promoted?.municipalityId).toBeUndefined();
  expect((await (await crew.get("/api/auth/me")).json()).user.role).toBe("admin");

  // Admin -> municipality staff (another admin still exists).
  await changeRole("second@e2e.test", "municipality", "m-beirut");
  await expect(page.getByText("Role changed to municipality staff.").last()).toBeVisible();
  expect(await UserModel.findOne({ email: "second@e2e.test" }).lean()).toMatchObject({ role: "municipality", municipalityId: "m-beirut" });

  // Same role again is refused; so is changing your own role.
  let dialog = await changeRole("second@e2e.test", "municipality", "m-beirut");
  await expect(dialog.getByRole("alert")).toHaveText("This staff member already has that role.");
  await dialog.getByRole("button", { name: "Cancel" }).click();
  dialog = await changeRole("admin@e2e.test", "municipality", "m-beirut");
  await expect(dialog.getByRole("alert")).toHaveText("You can't change your own role. Ask another admin.");
  expect(await UserModel.findOne({ email: "admin@e2e.test" }).lean()).toMatchObject({ role: "admin" });

  await crew.dispose();
});

test("a municipality account sees its notifications in the bell", async ({ page, playwright }) => {
  await createUser({ email: "beirut@e2e.test", role: "municipality", municipalityId: "m-beirut" });
  const admin = await apiAs(playwright, "admin@e2e.test");
  const { code } = await createReport({ status: "approved", title: "Broken lamp" });
  expect((await admin.post(`/api/admin/reports/${code}/assign`, { data: { municipalityId: "m-beirut" } })).status()).toBe(200);

  await loginAs(page, "beirut@e2e.test", "municipality");
  const bell = page.getByRole("button", { name: "Notifications" });
  await expect(bell).toBeVisible();
  await expect(bell).toContainText("1");
  await bell.click();
  const item = page.getByRole("menu").getByRole("menuitem").first();
  await expect(item).toContainText("New report assigned to you");
  await expect(item).toContainText(code);
  await item.click();
  await expect(page).toHaveURL(`/municipality/reports/${code}`);

  await admin.dispose();
});
