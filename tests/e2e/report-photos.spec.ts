/**
 * Starter reports: every report and every piece of repair evidence has its own photo, and no photo
 * is shared. Runs without the app or MongoDB (playwright.logic.config.ts).
 */
import { expect, test } from "@playwright/test";
import { DEMO_EVIDENCE } from "@/server/seed/admin-data";
import { REPORT_PHOTOS } from "@/server/seed/report-photos";
import { DEMO_REPORTS } from "@/server/seed/reports-data";

test("every report and evidence has its own photo", () => {
  const keys = [...DEMO_REPORTS.map((r) => r.id), ...DEMO_EVIDENCE.map((e) => `ev-${e.reportId}`)];
  expect(keys.filter((k) => !REPORT_PHOTOS[k])).toEqual([]);
  expect(Object.keys(REPORT_PHOTOS).filter((k) => !keys.includes(k))).toEqual([]);

  const files = Object.values(REPORT_PHOTOS).map((p) => p.file);
  expect(new Set(files).size).toBe(files.length);
  for (const p of Object.values(REPORT_PHOTOS)) {
    expect(p.file, p.file).toMatch(/\.(jpe?g)$/i);
    expect(p.author.length, p.file).toBeGreaterThan(0);
    expect(p.license, p.file).toMatch(/^(CC0|Public domain|CC BY(-SA)? [234]\.0)$/);
  }
});

test("every category has reports", () => {
  for (const category of ["pothole", "road", "streetlight", "garbage", "water", "other"]) {
    expect(DEMO_REPORTS.filter((r) => r.category === category).length, category).toBeGreaterThanOrEqual(3);
  }
});
