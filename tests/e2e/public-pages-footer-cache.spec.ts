/** Footer routes work (About, Privacy Policy and the rest), and the public-page freshness note shows. */
import { expect, test } from "@playwright/test";
import { resetDb } from "./helpers/db";

test.beforeAll(async () => { await resetDb(); });

const FOOTER = [
  ["About", "/about"],
  ["Contact", "/contact"],
  ["Privacy Policy", "/privacy"],
  ["FAQ", "/faq"],
  ["Community guidelines", "/guidelines"],
  ["Report misuse", "/report-misuse"],
] as const;

for (const [name, path] of FOOTER) {
  test(`footer link "${name}" opens ${path} with real content`, async ({ page }) => {
    await page.goto("/");
    const link = page.locator("footer").getByRole("link", { name, exact: true }).first();
    await expect(link).toHaveAttribute("href", path);
    await link.click();
    await expect(page).toHaveURL(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator("body")).not.toContainText("This page could not be found");
    expect((await page.locator("body").innerText()).length).toBeGreaterThan(600); // header and footer alone are shorter
  });
}

for (const path of ["/about", "/privacy"]) {
  test(`every link on ${path} leads somewhere`, async ({ page, request }) => {
    await page.goto(path);
    const hrefs = await page.locator("main a[href], footer a[href], header a[href]").evaluateAll((as) =>
      [...new Set((as as HTMLAnchorElement[]).map((a) => a.getAttribute("href")!))].filter((h) => h.startsWith("/") || h.startsWith("#")),
    );
    expect(hrefs.length).toBeGreaterThan(0);
    for (const href of hrefs.filter((h) => h.startsWith("/"))) {
      const res = await request.get(href, { maxRedirects: 5 });
      expect(res.status(), `${path} links to ${href}`).toBeLessThan(400);
    }
  });
}

test("the home and explore pages tell visitors updates can take up to 30 seconds", async ({ page }) => {
  for (const path of ["/", "/explore"]) {
    await page.goto(path);
    await expect(page.getByTestId("freshness-note")).toContainText("up to 30 seconds");
  }
});
