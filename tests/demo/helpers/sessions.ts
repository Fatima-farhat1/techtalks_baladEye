/**
 * Demonstration accounts and pre-authenticated browser sessions.
 *
 * Accounts are written straight into the temporary test database (never a real one:
 * `connectTestDb` refuses anything but the local `*_e2e` database). Each role then signs in once
 * through the app's real sign-in endpoint (the fake Google provider used by the e2e suite) and its
 * cookies are saved as a Playwright storage state, so recorded scenes start already signed in.
 */
import { mkdirSync } from "node:fs";
import path from "node:path";
import { request, type Browser, type BrowserContext, type BrowserContextOptions } from "@playwright/test";
import { E2E } from "../../e2e/env";
import { googleSignIn } from "../../e2e/helpers/auth";
import { resetDb } from "../../e2e/helpers/db";
import { createUser } from "../../e2e/helpers/factories";
import { DEMO_ACCOUNTS, type DemoRole } from "../fixtures/demo-report";

export const AUTH_DIR = path.join(process.cwd(), "demo-artifacts", ".auth");
export const authFile = (role: DemoRole) => path.join(AUTH_DIR, `${role}.json`);

/** Empties the temporary database and creates the three demonstration accounts. */
export async function seedDemoAccounts() {
  await resetDb();
  for (const account of Object.values(DEMO_ACCOUNTS)) await createUser(account);
}

/** Signs each role in once and stores its cookies. Each role gets its own file. */
export async function saveSessions() {
  mkdirSync(AUTH_DIR, { recursive: true });
  for (const role of Object.keys(DEMO_ACCOUNTS) as DemoRole[]) {
    const api = await request.newContext({ baseURL: E2E.baseURL });
    await googleSignIn(api, DEMO_ACCOUNTS[role].email);
    await api.storageState({ path: authFile(role) });
    await api.dispose();
  }
}

/** A fresh browser context signed in as `role`, isolated from every other role. */
export function contextFor(browser: Browser, role: DemoRole, options: BrowserContextOptions = {}): Promise<BrowserContext> {
  return browser.newContext({ baseURL: E2E.baseURL, storageState: authFile(role), ...options });
}
