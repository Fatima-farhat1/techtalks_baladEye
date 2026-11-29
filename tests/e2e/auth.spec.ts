import { expect, test, type BrowserContext } from "@playwright/test";
import { UserModel } from "@/server/models/user";
import { loginAs, submitLogin } from "./helpers/auth";
import { resetDb } from "./helpers/db";
import { createUser, PASSWORD } from "./helpers/factories";

const sessionCookie = async (context: BrowserContext) =>
  (await context.cookies()).find((c) => c.name === "be_session");

test.beforeAll(async () => {
  await resetDb();
  await createUser({ email: "resident@e2e.test" });
  await createUser({ email: "admin@e2e.test", role: "admin", fullName: "Admin Tester" });
  await createUser({ email: "municipality@e2e.test", role: "municipality", municipalityId: "m-beirut" });
  await createUser({ email: "locked@e2e.test" });
  await createUser({ email: "leaver@e2e.test", fullName: "Lea Verstappen" });
});

for (const role of ["resident", "admin", "municipality"] as const) {
  test(`${role} logs in and gets an httpOnly session cookie`, async ({ page, context }) => {
    await loginAs(page, `${role}@e2e.test`, role);
    expect(await sessionCookie(context)).toMatchObject({ httpOnly: true, sameSite: "Lax" });
  });
}

test("three wrong passwords lock the email, even for the right password", async ({ page, context }) => {
  await submitLogin(page, "locked@e2e.test", "wrong-password");
  await expect(page.getByText("2 attempts left")).toBeVisible();

  const login = page.getByRole("button", { name: "Login", exact: true });
  await login.click();
  await expect(page.getByText("1 attempt left")).toBeVisible();
  await login.click();
  await expect(page.getByText("0 attempts left")).toBeVisible();
  await login.click();
  await expect(page.getByText("Too many attempts.")).toBeVisible();

  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await login.click();
  await expect(page.getByText("Too many attempts.")).toBeVisible();
  await expect(page).toHaveURL("/login");
  expect(await sessionCookie(context)).toBeUndefined();
});

test("parallel guesses cannot get past the attempt limit", async ({ request }) => {
  await createUser({ email: "parallel@e2e.test" });
  const responses = await Promise.all(
    Array.from({ length: 8 }, () =>
      request.post("/api/auth/login", { data: { email: "parallel@e2e.test", password: "wrong-password" } }),
    ),
  );
  const statuses = responses.map((r) => r.status());
  expect(statuses.filter((s) => s === 401)).toHaveLength(3);
  expect(statuses.filter((s) => s === 429)).toHaveLength(5);
});

test("sign-up creates a resident account, whatever the email says", async ({ page, context }) => {
  await page.goto("/signup", { waitUntil: "networkidle" });
  await page.getByLabel("Full Name").fill("Admin Wannabe");
  await page.getByLabel("Email").fill("Admin.Wannabe@e2e.test");
  await page.getByLabel("Password", { exact: true }).fill("password123");
  await page.getByLabel("Confirm Password").fill("password123");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create Account" }).click();

  await expect(page).toHaveURL("/dashboard");
  expect(await sessionCookie(context)).toBeDefined();
  const user = await UserModel.findOne({ email: "admin.wannabe@e2e.test" }).select("+passwordHash").orFail();
  expect(user.role).toBe("resident");
  expect(user.passwordHash).toMatch(/^scrypt\$/);
});

test("sign-up with a taken email shows the error", async ({ page }) => {
  await page.goto("/signup", { waitUntil: "networkidle" });
  await page.getByLabel("Full Name").fill("Second Person");
  await page.getByLabel("Email").fill("resident@e2e.test");
  await page.getByLabel("Password", { exact: true }).fill("password123");
  await page.getByLabel("Confirm Password").fill("password123");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create Account" }).click();
  await expect(page.getByText("An account with this email already exists.")).toBeVisible();
});

test("logout removes the session cookie", async ({ page, context }) => {
  await loginAs(page, "leaver@e2e.test", "resident");
  await page.getByRole("button", { name: /Lea Verstappen/ }).click();
  await page.getByRole("menuitem", { name: "Logout" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Logout" }).click();
  await expect(page).toHaveURL("/login");
  await expect.poll(() => sessionCookie(context)).toBeUndefined();
});

test("auth API validates its input", async ({ request }) => {
  const bad = [
    request.post("/api/auth/login", { data: { email: "not-an-email", password: "x" } }),
    request.post("/api/auth/login", { data: { email: { $ne: null }, password: "x" } }),
    request.post("/api/auth/register", { data: { fullName: "A B", email: "short@e2e.test", password: "short" } }),
    request.post("/api/auth/login", { headers: { "Content-Type": "application/json" }, data: Buffer.from("{oops") }),
  ];
  for (const response of await Promise.all(bad)) {
    expect(response.status()).toBe(400);
    expect((await response.json()).message).toBeTruthy();
  }
  const forgot = await request.post("/api/auth/forgot-password", { data: { email: "nobody@e2e.test" } });
  expect(forgot.status()).toBe(200);
});
