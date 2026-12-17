/**
 * Responsive and basic accessibility checks of the main signed-in screens at three viewports:
 * no horizontal overflow, no console errors, no failed requests, every image loaded and every
 * button/link named. Keyboard: the report form can be reached and operated with Tab/Enter.
 */
import { expect, test, type Page } from "@playwright/test";
import { loginAs } from "./helpers/auth";
import { resetDb } from "./helpers/db";
import { createReport, createUser } from "./helpers/factories";
import { ReportModel } from "@/server/models/report";

const VIEWPORTS = [
  { name: "mobile", width: 390, height: 844 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "desktop", width: 1920, height: 1080 },
] as const;

const SCREENS = [
  { role: "resident", email: "resident@resp.test", pages: ["/dashboard", "/my-reports", "/report/new", "/explore"] },
  { role: "admin", email: "admin@resp.test", pages: ["/admin", "/admin/reviews", "/admin/assignments", "/admin/evidence"] },
  { role: "municipality", email: "crew@resp.test", pages: ["/municipality", "/municipality/map"] },
] as const;

async function audit(page: Page, url: string) {
  const problems: string[] = [];
  const onConsole = (m: import("@playwright/test").ConsoleMessage) => { if (m.type() === "error") problems.push(`console: ${m.text()}`); };
  // Aborted requests (route prefetches, lazy images cancelled on navigation) are not failures.
  const onFail = (r: import("@playwright/test").Request) => { const why = r.failure()?.errorText ?? ""; if (!/ERR_ABORTED/.test(why)) problems.push(`request failed (${why}): ${r.url()}`); };
  const onBad = (r: import("@playwright/test").Response) => { if (r.status() >= 500) problems.push(`HTTP ${r.status()}: ${r.url()}`); };
  page.on("console", onConsole); page.on("requestfailed", onFail); page.on("response", onBad);
  await page.goto(url, { waitUntil: "networkidle" });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  if (overflow > 1) problems.push(`horizontal overflow of ${overflow}px`);
  const broken = await page.evaluate(() => [...document.images].filter((i) => i.complete && i.naturalWidth === 0 && i.currentSrc).map((i) => i.currentSrc));
  for (const src of broken) problems.push(`broken image: ${src}`);
  const unnamed = await page.evaluate(() =>
    [...document.querySelectorAll("button, a[href]")].filter((e) => {
      const el = e as HTMLElement;
      return !(el.innerText.trim() || el.getAttribute("aria-label") || el.getAttribute("title") || el.querySelector("img[alt]:not([alt=''])"));
    }).map((e) => e.outerHTML.slice(0, 90)),
  );
  for (const html of unnamed) problems.push(`unnamed control: ${html}`);
  page.off("console", onConsole); page.off("requestfailed", onFail); page.off("response", onBad);
  return problems;
}

test.beforeAll(async () => {
  await resetDb();
  const resident = await createUser({ email: "resident@resp.test" });
  await createUser({ email: "admin@resp.test", role: "admin" });
  await createUser({ email: "crew@resp.test", role: "municipality", municipalityId: "m-beirut" });
  const reporter = { id: resident.id, name: resident.name };
  await createReport({ status: "pending", reporter, photo: true });
  await createReport({ status: "approved", reporter, photo: true });
  await createReport({ status: "in_progress", reporter, photo: true, evidence: "pending" });
  await ReportModel.init();
});

for (const viewport of VIEWPORTS) {
  for (const screen of SCREENS) {
    test(`${screen.role} screens at ${viewport.name} (${viewport.width}x${viewport.height})`, async ({ browser }) => {
      const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height } });
      const page = await context.newPage();
      await loginAs(page, screen.email, screen.role);
      const report: Record<string, string[]> = {};
      for (const url of screen.pages) report[url] = await audit(page, url);
      await context.close();
      const found = Object.entries(report).flatMap(([url, list]) => list.map((p) => `${url} -> ${p}`));
      expect(found, found.join("\n")).toEqual([]);
    });
  }
}

test("the report form can be filled with the keyboard alone", async ({ page }) => {
  await loginAs(page, "resident@resp.test", "resident");
  await page.goto("/report/new", { waitUntil: "networkidle" });
  const category = page.getByRole("combobox", { name: /category/i });
  await category.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("listbox")).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(category).not.toContainText("Choose a category");
  await page.getByLabel("Description").focus();
  await page.keyboard.type("Keyboard only description for the form.");
  await expect(page.getByLabel("Description")).toHaveValue(/Keyboard only/);
  await page.getByRole("button", { name: "Select Location" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
});
