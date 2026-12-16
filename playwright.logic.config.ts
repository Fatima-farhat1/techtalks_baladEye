/** Run TB-78 validation and service-rule checks without starting Next.js or MongoDB. */
import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: ["tb78-progress-validation.spec.ts", "tb78-progress-rules.spec.ts", "report-photos.spec.ts"],
  workers: 1,
  fullyParallel: false,
  reporter: [["list"]],
});
