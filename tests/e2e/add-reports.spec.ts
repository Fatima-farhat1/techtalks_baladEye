/**
 * `npm run reports:add` adds the starter reports, each with its own photo, filed by real resident
 * accounts (never the .test demo accounts), and adds nothing when run again.
 */
import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";
import { ReportModel } from "@/server/models/report";
import { REPORT_PHOTOS } from "@/server/seed/report-photos";
import { countPhotos, resetDb } from "./helpers/db";
import { createUser } from "./helpers/factories";
import { E2E } from "./env";

const run = (...args: string[]) =>
  execFileSync(process.execPath, ["--import", "tsx", "scripts/add-reports.ts", ...args], {
    // Offline: tests never call Wikimedia; the photos fall back to the generic ones.
    env: { ...process.env, MONGODB_URI: E2E.mongoUri, SEED_OFFLINE: "1" },
    stdio: "pipe",
  }).toString();

test.beforeAll(resetDb);

test("adds the starter reports under real resident accounts, once", async () => {
  // Without a resident account there is nobody to file them under.
  expect(() => run()).toThrow(/No resident accounts found/);

  const rana = await createUser({ email: "rana@e2e.test", fullName: "Rana Saleh" });
  const omar = await createUser({ email: "omar@e2e.test", fullName: "Omar Aziz" });
  await createUser({ email: "resident@baladeye.test", fullName: "Demo Resident" });

  const out = run();
  const total = Object.keys(REPORT_PHOTOS).filter((k) => k.startsWith("r-")).length;
  expect(out).toContain(`Added ${total} reports`);
  expect(await ReportModel.countDocuments()).toBe(total);
  expect(await ReportModel.countDocuments({ "reporter.id": { $nin: [rana.id, omar.id] } })).toBe(0);
  expect(await ReportModel.countDocuments({ "reporter.id": rana.id })).toBeGreaterThan(0);
  expect(await ReportModel.countDocuments({ "reporter.id": omar.id })).toBeGreaterThan(0);
  expect(await countPhotos()).toBeGreaterThan(0);
  for (const category of ["pothole", "road", "streetlight", "garbage", "water", "other"] as const) {
    expect(await ReportModel.countDocuments({ category }), category).toBeGreaterThanOrEqual(3);
  }

  expect(run()).toContain(`Added 0 reports, skipped ${total} already there`);
  expect(await ReportModel.countDocuments()).toBe(total);

  expect(() => run("--reporter", "nobody@e2e.test")).toThrow(/No account with this email: nobody@e2e.test/);
});
