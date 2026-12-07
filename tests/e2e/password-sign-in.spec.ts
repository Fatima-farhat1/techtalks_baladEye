/**
 * Username (or email) + password sign-in next to Google:
 *  - the login page tells newcomers to sign up with Google, and offers both ways in;
 *  - newcomers choose a username and password after Google; both are stored in MongoDB
 *    (the password as a scrypt hash only);
 *  - accounts from before passwords set one (username prefilled) on their next sign-in;
 *  - wrong passwords and too many attempts are refused; a signed-in user can change the password.
 */
import { expect, test, type Page } from "@playwright/test";
import { UserModel } from "@/server/models/user";
import { googleSignIn } from "./helpers/auth";
import { resetDb } from "./helpers/db";
import { createUser, TEST_PASSWORD } from "./helpers/factories";

test.beforeAll(async () => {
  await resetDb();
  await createUser({ email: "resident@e2e.test", username: "rana" });
  await createUser({ email: "boss@e2e.test", role: "admin", username: "the_boss" });
});

async function passwordSignIn(page: Page, identifier: string, password: string, path = "/login") {
  // Leave the last page first: a signed-in page redirects on its own once the cookie is gone.
  await page.goto("about:blank");
  await page.context().clearCookies();
  await page.goto(path, { waitUntil: "networkidle" });
  await page.getByLabel("Username or email").fill(identifier);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

async function setPassword(page: Page, password: string, confirm = password) {
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByLabel("Confirm password").fill(confirm);
}

const storedHash = async (email: string) =>
  (await UserModel.findOne({ email }).select("+passwordHash").lean())?.passwordHash;

test("the login page offers both ways in and tells newcomers to sign up with Google", async ({ page, request }) => {
  // Exactly two ways to sign in: no demo sign-in any more.
  const providers = (await (await request.get("/api/auth/providers")).json()) as Record<string, unknown>;
  expect(Object.keys(providers).sort()).toEqual(["google", "password"]);
  await page.goto("/login", { waitUntil: "networkidle" });
  await expect(page.getByTestId("signup-hint")).toContainText("New to BaladEye? Sign up with Google below.");
  await expect(page.getByLabel("Username or email")).toBeVisible();
  await expect(page.getByLabel("Password", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Continue with Google" })).toBeVisible();

  await page.goto("/admin/login", { waitUntil: "networkidle" });
  await expect(page.getByLabel("Username or email")).toBeVisible();
  await expect(page.getByRole("button", { name: "Continue with Google" })).toBeVisible();
});

test("a newcomer signs up with Google, sets a username and password, then signs in with either", async ({ page }) => {
  await googleSignIn(page.request, "maya@e2e.test", { name: "Maya Saad" });
  await page.goto("/welcome", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: "Choose your username and password" })).toBeVisible();
  await page.getByLabel("English username").fill("maya_s");
  await page.getByLabel(/I agree to the/).check();

  // Weak or mismatched passwords are refused before anything is stored.
  for (const [password, confirm, message] of [
    ["short1", "short1", "Use at least 8 characters, with a letter and a number"],
    ["onlyletters", "onlyletters", "Use at least 8 characters, with a letter and a number"],
    ["Secret123", "Secret124", "The passwords don't match"],
  ]) {
    await setPassword(page, password, confirm);
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByText(message).first()).toBeVisible();
    expect(await UserModel.exists({ email: "maya@e2e.test" })).toBeNull();
  }
  await setPassword(page, "Secret123");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page).toHaveURL("/dashboard");

  // Stored in MongoDB: username, Arabic username, and only a scrypt hash of the password.
  const user = await UserModel.findOne({ email: "maya@e2e.test" }).select("+passwordHash").lean();
  expect(user).toMatchObject({ username: "maya_s", role: "resident" });
  expect(user?.passwordHash).toMatch(/^scrypt\$16384\$8\$1\$/);
  expect(user?.passwordHash).not.toContain("Secret123");
  expect(user?.passwordSetAt).toBeInstanceOf(Date);
  // The hash never leaves the server.
  expect(JSON.stringify(await (await page.request.get("/api/auth/me")).json())).not.toContain("scrypt");

  // Username + password, any case.
  await passwordSignIn(page, "Maya_S", "Secret123");
  await expect(page).toHaveURL("/dashboard");
  // Email + password.
  await passwordSignIn(page, "maya@e2e.test", "Secret123");
  await expect(page).toHaveURL("/dashboard");
  expect((await (await page.request.get("/api/auth/me")).json()).user.username).toBe("maya_s");
});

test("a wrong password is refused, and too many attempts are slowed down", async ({ page }) => {
  await passwordSignIn(page, "rana", "WrongPass1");
  await expect(page.getByText("Wrong username, email or password.")).toBeVisible();
  await expect(page).toHaveURL("/login");
  expect((await page.request.get("/api/auth/me")).status()).toBe(401);
  await passwordSignIn(page, "nobody_here", "WrongPass1");
  await expect(page.getByText("Wrong username, email or password.")).toBeVisible();

  // 10 tries per account per 15 minutes: the 11th is refused even with the right password.
  for (let i = 1; i < 10; i++) {
    await page.getByLabel("Username or email").fill("rana");
    await page.getByLabel("Password", { exact: true }).fill(`WrongPass${i}`);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeEnabled();
  }
  await passwordSignIn(page, "rana", TEST_PASSWORD);
  await expect(page.getByText("Too many sign-in attempts. Wait 15 minutes, or continue with Google.")).toBeVisible();
  expect((await page.request.get("/api/auth/me")).status()).toBe(401);
});

test("an account from before passwords keeps its username and sets a password on its next sign-in", async ({ page }) => {
  await createUser({ email: "old@e2e.test", username: "old_timer", usernameAr: "القديم", password: null });

  // No password yet: the form can't sign them in.
  await passwordSignIn(page, "old_timer", "Anything1");
  await expect(page.getByText("Wrong username, email or password.")).toBeVisible();

  // Google sign-in sends them to the setup step, with their username filled in; nothing else opens.
  await page.context().clearCookies();
  expect(await googleSignIn(page.request, "old@e2e.test")).toBe("/welcome");
  await page.goto("/dashboard");
  await expect(page).toHaveURL("/welcome?next=%2Fdashboard");
  expect((await page.request.get("/api/auth/me")).status()).toBe(401);
  await expect(page.getByText("BaladEye now has passwords.")).toBeVisible();
  await expect(page.getByLabel("English username")).toHaveValue("old_timer");
  await expect(page.getByLabel("Arabic username")).toHaveValue("القديم");
  await setPassword(page, "Oldie2026");
  await page.getByLabel(/I agree to the/).check();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page).toHaveURL("/dashboard");
  expect(await storedHash("old@e2e.test")).toMatch(/^scrypt\$/);
  expect(await UserModel.findOne({ email: "old@e2e.test" }).lean()).toMatchObject({ username: "old_timer" });

  await passwordSignIn(page, "old_timer", "Oldie2026");
  await expect(page).toHaveURL("/dashboard");
  // Its Arabic username (kept, as it was filled in and submitted) signs in too.
  expect(await UserModel.findOne({ email: "old@e2e.test" }).lean()).toMatchObject({ usernameAr: "القديم" });
  await passwordSignIn(page, "القديم", "Oldie2026");
  await expect(page).toHaveURL("/dashboard");
});

test("someone may sign up with an Arabic username and sign in with it", async ({ page }) => {
  await googleSignIn(page.request, "layla@e2e.test", { name: "Layla" });
  await page.goto("/welcome", { waitUntil: "networkidle" });
  await page.getByLabel("English username").fill("");
  await page.getByLabel("Arabic username").fill("ليلى_٧");
  await page.getByLabel(/I agree to the/).check();
  await setPassword(page, "Layla2026");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page).toHaveURL("/dashboard");
  expect(await UserModel.findOne({ email: "layla@e2e.test" }).lean()).toMatchObject({ username: "ليلى_7" });
  // Typed with Arabic or Western digits, it is the same username.
  await passwordSignIn(page, "ليلى_٧", "Layla2026");
  await expect(page).toHaveURL("/dashboard");
  await passwordSignIn(page, "ليلى_7", "Layla2026");
  await expect(page).toHaveURL("/dashboard");
});

test("staff set a password once too, and may change their username; then sign in on the admin page", async ({ page }) => {
  await createUser({ email: "mod@e2e.test", role: "admin", username: "old_mod", password: null });
  expect(await googleSignIn(page.request, "mod@e2e.test")).toBe("/welcome");
  await page.goto("/welcome", { waitUntil: "networkidle" });
  await expect(page.getByLabel(/I agree to the/)).toHaveCount(0);
  await page.getByLabel("English username").fill("the_boss"); // taken
  await setPassword(page, "Moderate1");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("This username is taken. Try another one.")).toBeVisible();
  await page.getByLabel("English username").fill("new_mod");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page).toHaveURL("/admin");
  expect(await UserModel.findOne({ email: "mod@e2e.test" }).lean()).toMatchObject({ username: "new_mod", role: "admin" });

  await passwordSignIn(page, "new_mod", "Moderate1", "/admin/login");
  await expect(page).toHaveURL("/admin");
});

test("a signed-in user changes their password", async ({ page }) => {
  await passwordSignIn(page, "the_boss", TEST_PASSWORD);
  await expect(page).toHaveURL("/admin");
  await page.getByRole("link", { name: "Change password" }).first().click();
  await expect(page).toHaveURL("/account/password");
  await page.getByLabel("New password").fill("Fresh2026");
  await page.getByLabel("Confirm password").fill("Fresh2027");
  await page.getByRole("button", { name: "Save password" }).click();
  await expect(page.getByText("The passwords don't match")).toBeVisible();
  await page.getByLabel("Confirm password").fill("Fresh2026");
  await page.getByRole("button", { name: "Save password" }).click();
  await expect(page.getByRole("status")).toHaveText("Password changed.");

  await passwordSignIn(page, "the_boss", TEST_PASSWORD);
  await expect(page.getByText("Wrong username, email or password.")).toBeVisible();
  await passwordSignIn(page, "the_boss", "Fresh2026");
  await expect(page).toHaveURL("/admin");

  // Signed out, the page sends them to log in.
  await page.goto("about:blank");
  await page.context().clearCookies();
  await page.goto("/account/password");
  await expect(page).toHaveURL(/\/login\?next=%2Faccount%2Fpassword/);
});

test("signed-out visitors get one Login / Sign Up button, which opens the sign-in page", async ({ page }) => {
  await page.context().clearCookies();
  for (const path of ["/", "/explore"]) {
    await page.goto(path, { waitUntil: "networkidle" });
    await expect(page.getByRole("link", { name: "Sign Up", exact: true })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Login", exact: true }).filter({ visible: true })).toHaveCount(0);
    const button = page.getByRole("link", { name: "Login / Sign Up" }).filter({ visible: true });
    await expect(button).toHaveCount(1);
  }
  await page.getByRole("link", { name: "Login / Sign Up" }).filter({ visible: true }).click();
  await expect(page).toHaveURL("/login");
  await expect(page.getByTestId("signup-hint")).toBeVisible();
});
