/** Phones: public pages fit the screen (no sideways scrolling) at common small widths. */
import { expect, test } from "@playwright/test";
import { resetDb } from "./helpers/db";
import { createReport } from "./helpers/factories";

const PAGES = ["/", "/explore", "/about", "/how-it-works", "/faq", "/contact", "/login"];
const WIDTHS = [320, 360, 375];

test.beforeAll(async () => {
  await resetDb();
  // Long, unbroken titles are what used to push the Explore list wider than the screen.
  for (let i = 0; i < 3; i++) {
    await createReport({ status: "approved", title: `Deep pothole outside the pharmacy on Bliss Street number ${i}` });
  }
});

for (const width of WIDTHS) {
  test(`public pages fit a ${width}px wide phone`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width, height: 800 }, isMobile: true, hasTouch: true });
    const page = await context.newPage();
    for (const path of PAGES) {
      await page.goto(path, { waitUntil: "networkidle" });
      const pageWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(pageWidth, `${path} is wider than the screen`).toBeLessThanOrEqual(width);
    }
    await context.close();
  });
}
