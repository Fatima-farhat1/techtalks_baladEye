/**
 * Making someone an admin on the Staff page writes the role to MongoDB, for a resident or for
 * municipality staff, and takes effect on their existing session at once.
 */
import { expect, test } from "@playwright/test";
import { UserModel } from "@/server/models/user";
import { apiAs, loginAs } from "./helpers/auth";
import { resetDb } from "./helpers/db";
import { createUser } from "./helpers/factories";

test.beforeAll(async () => {
  await resetDb();
  await createUser({ email: "admin@e2e.test", role: "admin" });
  await createUser({ email: "resident@e2e.test" });
  await createUser({ email: "crew@e2e.test", role: "municipality", municipalityId: "m-beirut" });
});

test("making a resident or municipality staff an admin updates MongoDB", async ({ page, playwright }) => {
  const resident = await apiAs(playwright, "resident@e2e.test");
  const crew = await apiAs(playwright, "crew@e2e.test");
  await loginAs(page, "admin@e2e.test", "admin");
  await page.goto("/admin/staff", { waitUntil: "networkidle" });

  const makeAdmin = async (email: string) => {
    await page.getByLabel("Google email").fill(email);
    await page.getByRole("combobox", { name: "Role" }).selectOption("admin");
    await page.getByRole("button", { name: "Add staff" }).click();
  };

  await makeAdmin("resident@e2e.test");
  await expect(page.getByText("Made an admin.")).toBeVisible();
  expect(await UserModel.findOne({ email: "resident@e2e.test" }).lean()).toMatchObject({ role: "admin" });
  expect((await (await resident.get("/api/auth/me")).json()).user.role).toBe("admin");

  await makeAdmin("crew@e2e.test");
  await expect(page.getByText("Made an admin.").last()).toBeVisible();
  const promoted = await UserModel.findOne({ email: "crew@e2e.test" }).lean();
  expect(promoted).toMatchObject({ role: "admin" });
  expect(promoted?.municipalityId).toBeUndefined();
  expect((await (await crew.get("/api/auth/me")).json()).user.role).toBe("admin");

  await makeAdmin("crew@e2e.test");
  await expect(page.getByRole("main").getByText("This email is already an admin.")).toBeVisible();

  await resident.dispose();
  await crew.dispose();
});
