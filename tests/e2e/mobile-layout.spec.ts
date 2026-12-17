/** Phones: public pages fit the screen (no sideways scrolling) at common small widths. */
import { expect, test } from "@playwright/test";
import { resetDb } from "./helpers/db";
import { createReport, createUser } from "./helpers/factories";
import { loginAs } from "./helpers/auth";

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

/** Signed-in pages from the owner's phone video: My Reports' sort box made the page 413 px wide. */
const SIGNED_IN = [
  { role: "resident" as const, email: "phone-resident@baladeye.test", pages: ["/dashboard", "/my-reports", "/report/new"] },
  { role: "admin" as const, email: "phone-admin@baladeye.test", pages: ["/admin", "/admin/reviews", "/admin/evidence", "/admin/flagged", "/admin/assignments", "/admin/messages", "/admin/staff", "/my-reports"] },
];

for (const { role, email, pages } of SIGNED_IN) {
  test(`${role} pages fit a 360px wide phone`, async ({ browser }) => {
    await createUser({ email, role });
    const context = await browser.newContext({ viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true });
    const page = await context.newPage();
    await loginAs(page, email, role);
    for (const path of pages) {
      await page.goto(path, { waitUntil: "networkidle" });
      const pageWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(pageWidth, `${path} is wider than the screen`).toBeLessThanOrEqual(360);
    }
    await context.close();
  });
}

test("admin overview links are styled (button classes reach server pages)", async ({ page }) => {
  await createUser({ email: "styled-admin@baladeye.test", role: "admin" });
  await loginAs(page, "styled-admin@baladeye.test", "admin");
  const queue = page.getByRole("link", { name: "Open Review Queue" });
  await expect(queue).not.toHaveAttribute("class", /undefined/);
  await expect(queue).toHaveCSS("display", "flex");
});
