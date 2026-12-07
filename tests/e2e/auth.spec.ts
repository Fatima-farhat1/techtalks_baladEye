/**
 * Google sign-in (Auth.js): every role signs in with Google, newcomers choose a username and
 * password before their account is stored (password sign-in: password-sign-in.spec.ts), older accounts and staff invites are linked by verified email,
 * and the password endpoints are gone. Google is helpers/fake-google.ts.
 */
import { expect, test, type BrowserContext } from "@playwright/test";
import { UserModel } from "@/server/models/user";
import { E2E } from "./env";
import { apiAs, clickGoogleSignIn, googleSignIn, loginAs } from "./helpers/auth";
import { resetDb } from "./helpers/db";
import { createReport, createUser } from "./helpers/factories";
import { fakeGoogleSub } from "./helpers/fake-google";

const SESSION = "authjs.session-token";
const sessionCookie = async (context: BrowserContext) => (await context.cookies()).find((c) => c.name === SESSION);

test.beforeAll(async () => {
  await resetDb();
  await createUser({ email: "resident@e2e.test" });
  await createUser({ email: "admin@e2e.test", role: "admin", fullName: "Admin Tester" });
  await createUser({ email: "municipality@e2e.test", role: "municipality", municipalityId: "m-beirut" });
  await createUser({ email: "leaver@e2e.test", fullName: "Lea Verstappen" });
});

for (const role of ["resident", "admin", "municipality"] as const) {
  test(`${role} signs in with Google and gets an httpOnly session cookie`, async ({ page, context }) => {
    await loginAs(page, `${role}@e2e.test`, role);
    expect(await sessionCookie(context)).toMatchObject({ httpOnly: true, sameSite: "Lax" });
    // The cookie holds an encrypted token, not the email or name.
    expect((await sessionCookie(context))!.value).not.toContain(role);
  });
}

test("a newcomer chooses a username before their account is stored", async ({ page }) => {
  await clickGoogleSignIn(page, "nadia@e2e.test", "/login", { name: "Nadia Khoury" });
  await expect(page).toHaveURL("/welcome");
  await expect(page.getByText("Signed in with Google as Nadia Khoury (nadia@e2e.test).")).toBeVisible();
  expect(await UserModel.exists({ email: "nadia@e2e.test" })).toBeNull();

  // Halfway signed in is not signed in: pages send them back here, APIs refuse.
  await page.goto("/dashboard");
  await expect(page).toHaveURL("/welcome?next=%2Fdashboard");
  expect((await page.request.get("/api/auth/me")).status()).toBe(401);

  const username = page.getByLabel("English username");
  await page.getByLabel("Password", { exact: true }).fill("Secret123");
  await page.getByLabel("Confirm password").fill("Secret123");
  const submit = () => page.getByRole("button", { name: "Continue" }).click();
  await expect(username).toHaveValue("nadia");
  await username.fill("Resident"); // taken by resident@e2e.test, whatever the case
  await page.getByLabel(/I agree to the/).check();
  await submit();
  await expect(page.getByText("This username is taken. Try another one.")).toBeVisible();
  for (const bad of ["ab", "admin", "no spaces", "x__baladeye"]) {
    await username.fill(bad);
    await submit();
    await expect(page.getByRole("alert").or(page.getByText(/Use 3 to 20|not available/)).first()).toBeVisible();
    expect(await UserModel.exists({ email: "nadia@e2e.test" })).toBeNull();
  }
  await page.getByLabel(/I agree to the/).uncheck();
  await username.fill("Nadia_K");
  await submit();
  await expect(page.getByText("Please accept to continue")).toBeVisible();

  await page.getByLabel(/I agree to the/).check();
  await page.getByLabel("District (optional)").selectOption("Tripoli");
  await submit();
  await expect(page).toHaveURL("/dashboard");

  const user = await UserModel.findOne({ email: "nadia@e2e.test" }).lean();
  expect(user).toMatchObject({ username: "nadia_k", fullName: "Nadia Khoury", role: "resident", district: "Tripoli", googleId: fakeGoogleSub("nadia@e2e.test") });
  expect(user?.acceptedTermsAt).toBeInstanceOf(Date);
  const me = await (await page.request.get("/api/auth/me")).json();
  expect(me.user).toMatchObject({ username: "nadia_k", role: "resident" });

  // Next time: straight in, no username step.
  await page.context().clearCookies();
  await googleSignIn(page.request, "nadia@e2e.test");
  await page.goto("/login");
  await expect(page).toHaveURL("/dashboard");
});

test("English, Arabic or both usernames: at least one, each unique across both", async ({ page }) => {
  // An older account's Arabic username counts too.
  await createUser({ email: "taken.ar@e2e.test", usernameAr: "سمير" });
  await createUser({ email: "taken.en@e2e.test", username: "samir" });
  await googleSignIn(page.request, "samir@e2e.test", { name: "Samir" });
  await page.goto("/welcome", { waitUntil: "networkidle" });
  await page.getByLabel(/I agree to the/).check();
  await page.getByLabel("Password", { exact: true }).fill("Secret123");
  await page.getByLabel("Confirm password").fill("Secret123");
  const english = page.getByLabel("English username");
  const arabic = page.getByLabel("Arabic username");
  const submit = () => page.getByRole("button", { name: "Continue" }).click();

  // Neither: refused.
  await english.fill("");
  await submit();
  await expect(page.getByText("Choose a username in English, Arabic or both").first()).toBeVisible();
  // Each field takes its own script only, and nothing reserved or taken (in either field of anyone).
  for (const [field, bad, message] of [
    [english, "سمير_1", "Use 3 to 20 English letters, numbers or _"],
    [english, "SAMIR", "This username is taken. Try another one."],
    [arabic, "samir_ar", "Use 3 to 20 Arabic letters, numbers or _"],
    [arabic, "سَمير", "Use 3 to 20 Arabic letters, numbers or _"],
    [arabic, "سـمير", "Use 3 to 20 Arabic letters, numbers or _"],
    [arabic, "مشرف_بيروت", "This username is not available"],
    [arabic, "سمير", "This Arabic username is taken. Try another one."],
  ] as const) {
    await english.fill("");
    await arabic.fill("");
    await field.fill(bad);
    await submit();
    await expect(page.getByText(message).first(), bad).toBeVisible();
    expect(await UserModel.exists({ email: "samir@e2e.test" })).toBeNull();
  }

  // Only an Arabic username is enough. Arabic digits are stored as 0-9.
  await english.fill("");
  await arabic.fill("سمير_٢٠");
  await submit();
  await expect(page).toHaveURL("/dashboard");
  const user = await UserModel.findOne({ email: "samir@e2e.test" }).lean();
  expect(user).toMatchObject({ username: "سمير_20" });
  expect(user?.usernameAr).toBeUndefined();
  // Shown whatever the site's language.
  await expect(page.getByRole("button", { name: /سمير_20/ })).toBeVisible();
  await page.evaluate(() => localStorage.setItem("baladeye.lang", "ar"));
  await page.reload({ waitUntil: "networkidle" });
  await expect(page.getByRole("button", { name: /سمير_20/ })).toBeVisible();
  await page.evaluate(() => localStorage.setItem("baladeye.lang", "en"));

  // Both: the English one in English, the Arabic one in Arabic. Nobody may reuse either.
  await page.goto("about:blank");
  await page.context().clearCookies();
  await googleSignIn(page.request, "nour@e2e.test", { name: "Nour" });
  await page.goto("/welcome", { waitUntil: "networkidle" });
  await english.fill("nour_h");
  await arabic.fill("سمير_20"); // taken by the account above
  await page.getByLabel(/I agree to the/).check();
  await page.getByLabel("Password", { exact: true }).fill("Secret123");
  await page.getByLabel("Confirm password").fill("Secret123");
  await submit();
  await expect(page.getByText("This Arabic username is taken. Try another one.")).toBeVisible();
  await arabic.fill("نور_ح");
  await submit();
  await expect(page).toHaveURL("/dashboard");
  expect(await UserModel.findOne({ email: "nour@e2e.test" }).lean()).toMatchObject({ username: "nour_h", usernameAr: "نور_ح" });
  await expect(page.getByRole("button", { name: /nour_h/ })).toBeVisible();
  await page.evaluate(() => localStorage.setItem("baladeye.lang", "ar"));
  await page.reload({ waitUntil: "networkidle" });
  await expect(page.getByRole("button", { name: /نور_ح/ })).toBeVisible();
  await page.evaluate(() => localStorage.setItem("baladeye.lang", "en"));
});

test("an account from before Google sign-in is linked by email and keeps its reports", async ({ page }) => {
  const old = await createUser({ email: "old.timer@e2e.test", fullName: "Old Timer", username: null });
  await createReport({ title: "My old pothole", reporter: { id: old.id, name: old.name } });

  expect(await googleSignIn(page.request, "Old.Timer@e2e.test")).toBe("/welcome");
  await page.goto("/welcome", { waitUntil: "networkidle" });
  await page.getByLabel("English username").fill("old_timer");
  await page.getByLabel("Password", { exact: true }).fill("Secret123");
  await page.getByLabel("Confirm password").fill("Secret123");
  await page.getByLabel(/I agree to the/).check();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page).toHaveURL("/dashboard");

  const user = await UserModel.findById(old.id).lean();
  expect(user).toMatchObject({ username: "old_timer", googleId: fakeGoogleSub("old.timer@e2e.test") });
  expect(await UserModel.countDocuments({ email: "old.timer@e2e.test" })).toBe(1);
  await page.goto("/my-reports");
  await expect(page.getByText("My old pothole")).toBeVisible();
});

test("an admin adds staff by Google email; removing them takes effect at once", async ({ page, playwright }) => {
  await loginAs(page, "admin@e2e.test", "admin");
  await page.goto("/admin/staff", { waitUntil: "networkidle" });
  await page.getByLabel("Google email").fill("Crew.Lead@e2e.test");
  await page.getByRole("combobox", { name: "Municipality" }).selectOption("m-tripoli");
  await page.getByRole("button", { name: "Add staff" }).click();
  const row = page.getByRole("listitem").filter({ hasText: "crew.lead@e2e.test" });
  await expect(row).toContainText("Not signed in yet");
  await expect(row).toContainText("Tripoli Municipality");

  // The invited Google account signs in, chooses only a username (no terms or district), and is staff.
  const crew = await playwright.request.newContext({ baseURL: E2E.baseURL });
  expect(await googleSignIn(crew, "crew.lead@e2e.test")).toBe("/welcome");
  const staffPage = await page.context().browser()!.newPage();
  await staffPage.context().addCookies(await crew.storageState().then((s) => s.cookies));
  await staffPage.goto(`${E2E.baseURL}/welcome`, { waitUntil: "networkidle" });
  await expect(staffPage.getByLabel(/I agree to the/)).toHaveCount(0);
  await expect(staffPage.getByLabel("District (optional)")).toHaveCount(0);
  await staffPage.getByLabel("English username").fill("tripoli_crew");
  await staffPage.getByLabel("Password", { exact: true }).fill("Secret123");
  await staffPage.getByLabel("Confirm password").fill("Secret123");
  await staffPage.getByRole("button", { name: "Continue" }).click();
  await expect(staffPage).toHaveURL(`${E2E.baseURL}/municipality`);
  await staffPage.close();
  expect((await (await crew.get("/api/auth/me")).json()).user).toMatchObject({ role: "municipality", username: "tripoli_crew" });

  await page.reload({ waitUntil: "networkidle" });
  await expect(row).toContainText("Signed in before");
  await row.getByRole("button", { name: "Remove" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Remove" }).click();
  await expect(row).toHaveCount(0);
  // Same session cookie, no new sign-in: the role is read from the database on every request.
  expect((await (await crew.get("/api/auth/me")).json()).user.role).toBe("resident");
  await crew.dispose();

  // Admins can't remove themselves, and an invite that never signed in is deleted.
  await page.getByLabel("Google email").fill("never@e2e.test");
  await page.getByRole("combobox", { name: "Role" }).selectOption("admin");
  await page.getByRole("button", { name: "Add staff" }).click();
  const invite = page.getByRole("listitem").filter({ hasText: "never@e2e.test" });
  await invite.getByRole("button", { name: "Remove" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Remove" }).click();
  await expect(invite).toHaveCount(0);
  expect(await UserModel.exists({ email: "never@e2e.test" })).toBeNull();
  const self = page.getByRole("listitem").filter({ hasText: "admin@e2e.test" });
  await self.getByRole("button", { name: "Remove" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Remove" }).click();
  await expect(page.getByRole("dialog").getByText("You can't remove yourself. Ask another admin.")).toBeVisible();
});

test("only admins may manage staff", async ({ playwright, request }) => {
  const resident = await apiAs(playwright, "resident@e2e.test");
  for (const api of [request, resident]) {
    const response = await api.get("/admin/staff", { maxRedirects: 0 });
    expect(response.status()).not.toBe(200);
  }
  await resident.dispose();
});

test("a Google email that isn't verified is refused", async ({ page }) => {
  expect(await googleSignIn(page.request, "unverified@e2e.test", { unverified: true })).toBe("/login?error=EmailNotVerified");
  expect((await page.request.get("/api/auth/me")).status()).toBe(401);
  await page.goto("/login?error=EmailNotVerified");
  await expect(page.getByText("Use a Google account with a verified email address.")).toBeVisible();
});

test("a second Google account can't take over an email already linked", async ({ request, playwright }) => {
  await googleSignIn(request, "resident@e2e.test"); // links resident@e2e.test to its Google account
  const stranger = await playwright.request.newContext({ baseURL: E2E.baseURL });
  expect(await googleSignIn(stranger, "resident@e2e.test", { sub: "someone-else" })).toBe("/login?error=AccountConflict");
  expect((await stranger.get("/api/auth/me")).status()).toBe(401);
  await stranger.dispose();
  const user = await UserModel.findOne({ email: "resident@e2e.test" }).lean();
  expect(user?.googleId).toBe(fakeGoogleSub("resident@e2e.test"));
});

test("sign-in needs Auth.js's CSRF token", async ({ request }) => {
  const response = await request.post("/api/auth/signin/google?login_hint=resident@e2e.test", {
    form: { callbackUrl: "/continue" },
    maxRedirects: 0,
  });
  expect(response.headers().location ?? "").not.toContain(E2E.googleUrl);
  expect((await request.get("/api/auth/me")).status()).toBe(401);
});

test("logout removes the session cookie", async ({ page, context }) => {
  await loginAs(page, "leaver@e2e.test", "resident");
  await page.getByRole("button", { name: /leaver/ }).click();
  await page.getByRole("menuitem", { name: "Logout" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Logout" }).click();
  await expect(page).toHaveURL("/login");
  await expect.poll(() => sessionCookie(context)).toBeUndefined();
  expect((await page.request.get("/api/auth/me")).status()).toBe(401);
});

test("the old password system is gone: no old endpoints or pages, only scrypt hashes", async ({ request, page }) => {
  for (const path of ["/api/auth/login", "/api/auth/register", "/api/auth/forgot-password", "/api/auth/reset-password"]) {
    const response = await request.post(path, { data: { email: "resident@e2e.test", password: "Passw0rd!e2e" } });
    expect(response.status(), path).toBeGreaterThanOrEqual(400);
  }
  expect((await request.get("/api/auth/me")).status()).toBe(401);
  for (const path of ["/forgot-password", "/reset-password"]) expect((await request.get(path)).status(), path).toBe(404);
  await page.goto("/signup");
  await expect(page).toHaveURL("/login");
  await expect(page.getByRole("button", { name: "Continue with Google" })).toBeVisible();
  // The new username/password form (password-sign-in.spec.ts) is there instead.
  await expect(page.getByLabel("Password", { exact: true })).toBeVisible();
  expect(await UserModel.collection.countDocuments({ passwordHash: { $exists: true, $not: /^scrypt\$/ } })).toBe(0);
});
