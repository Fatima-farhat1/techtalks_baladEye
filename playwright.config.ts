import { defineConfig, devices } from "@playwright/test";
import { E2E } from "./tests/e2e/env";

export default defineConfig({
  testDir: "./tests/e2e",
  // One database is shared by every spec, so run them one at a time.
  workers: 1,
  fullyParallel: false,
  reporter: [["list"]],
  use: { baseURL: E2E.baseURL, trace: "retain-on-failure" },
  // Uses the installed Google Chrome. Set PW_CHANNEL=chromium (after
  // `npx playwright install chromium`) on a machine without it.
  projects: [{ name: "chrome", use: { ...devices["Desktop Chrome"], channel: process.env.PW_CHANNEL || "chrome" } }],
  webServer: {
    command: "node --import tsx tests/e2e/start-server.ts",
    url: `${E2E.baseURL}/login`,
    timeout: 600_000,
    reuseExistingServer: false,
    stdout: "pipe",
    stderr: "pipe",
  },
});
