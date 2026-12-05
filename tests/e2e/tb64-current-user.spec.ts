/** TB-64: current user profile API. No screen calls it yet, so this is API only. */
import { expect, test } from "@playwright/test";
import { E2E } from "./env";
import { UserModel } from "@/server/models/user";
import { apiAs } from "./helpers/auth";
import { resetDb } from "./helpers/db";
import { createUser } from "./helpers/factories";

test.beforeAll(async () => {
  await resetDb();
  await createUser({ email: "resident@e2e.test", fullName: "Rana Haddad" });
  await createUser({ email: "admin@e2e.test", role: "admin", fullName: "Admin User" });
  await createUser({ email: "crew@e2e.test", role: "municipality", municipalityId: "m-beirut" });
});

test("each role reads its own profile, and nothing private like its Google id", async ({ playwright }) => {
  for (const [email, role] of [
    ["resident@e2e.test", "resident"],
    ["admin@e2e.test", "admin"],
    ["crew@e2e.test", "municipality"],
  ] as const) {
    const api = await apiAs(playwright, email);
    const response = await api.get("/api/auth/me");
    expect(response.status()).toBe(200);
    expect(response.headers()["cache-control"]).toContain("no-store");
    const body = await response.json();
    expect(body.user).toMatchObject({ email, role });
    for (const key of Object.keys(body.user)) expect(["id", "fullName", "username", "usernameAr", "email", "role", "district"]).toContain(key);
    expect(JSON.stringify(body)).not.toMatch(/passwordHash|scrypt|googleId|g-[0-9a-f]{20}/);
    await api.dispose();
  }
});

test("signed out, forged or logged-out sessions get 401", async ({ playwright, request }) => {
  expect((await request.get("/api/auth/me")).status()).toBe(401);

  const forged = await playwright.request.newContext({
    baseURL: E2E.baseURL,
    extraHTTPHeaders: { cookie: "authjs.session-token=eyJhbGciOiJkaXIifQ..forged.token.x" },
  });
  expect((await forged.get("/api/auth/me")).status()).toBe(401);
  await forged.dispose();

  const api = await apiAs(playwright, "resident@e2e.test");
  expect((await api.get("/api/auth/me")).status()).toBe(200);
  await api.post("/api/auth/logout");
  expect((await api.get("/api/auth/me")).status()).toBe(401);
  await api.dispose();
});

test("the profile is read from the database, not the cookie", async ({ playwright }) => {
  await createUser({ email: "changing@e2e.test", fullName: "Old Name" });
  const api = await apiAs(playwright, "changing@e2e.test");
  await UserModel.updateOne({ email: "changing@e2e.test" }, { fullName: "New Name", role: "admin" });
  expect((await (await api.get("/api/auth/me")).json()).user).toMatchObject({ fullName: "New Name", role: "admin" });

  // A deleted account loses its session at once.
  await UserModel.deleteOne({ email: "changing@e2e.test" });
  expect((await api.get("/api/auth/me")).status()).toBe(401);
  await api.dispose();
});
