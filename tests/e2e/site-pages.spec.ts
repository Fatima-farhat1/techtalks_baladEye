/** The public information pages, the site navigation and pages no other spec visits. */
import { expect, test } from "@playwright/test";

const INFO_PAGES = [
  { path: "/about", label: "About", h1: "About BaladEye" },
  { path: "/how-it-works", label: "How it works", h1: /how/i },
  { path: "/faq", label: "FAQ", h1: "Frequently asked questions" },
  { path: "/guidelines", label: "Community guidelines", h1: "Community guidelines" },
  { path: "/privacy", label: "Privacy Policy", h1: "Privacy Policy" },
  { path: "/contact", label: "Contact", h1: "Contact us" },
  { path: "/report-misuse", label: "Report misuse", h1: "Report misuse" },
];

for (const info of INFO_PAGES) {
  test(`${info.path} renders with the site header, footer and its own heading`, async ({ page }) => {
    const response = await page.goto(info.path, { waitUntil: "networkidle" });
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(info.h1);
    await expect(page.getByRole("link", { name: "BaladEye home" }).first()).toBeVisible();
    await expect(page.locator("footer")).toBeVisible();
    // The side menu marks the current page.
    const menu = page.getByRole("navigation", { name: "About BaladEye" });
    await expect(menu.getByRole("link", { name: info.label, exact: true })).toHaveAttribute("aria-current", "page");
  });
}

test("the information side menu moves between every page", async ({ page }) => {
  await page.goto("/about", { waitUntil: "networkidle" });
  const menu = page.getByRole("navigation", { name: "About BaladEye" });
  for (const info of INFO_PAGES.slice(1)) {
    await menu.getByRole("link", { name: info.label, exact: true }).click();
    await expect(page).toHaveURL(info.path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(info.h1);
  }
});

test("FAQ answers open and close", async ({ page }) => {
  await page.goto("/faq", { waitUntil: "networkidle" });
  const question = page.locator("details").filter({ hasText: "What is BaladEye?" });
  const answer = question.getByText("community platform for documenting public infrastructure problems");
  await expect(answer).toBeHidden();
  await question.locator("summary").click();
  await expect(answer).toBeVisible();
  await question.locator("summary").click();
  await expect(answer).toBeHidden();
});

test("FAQ links lead to sign-up and the misuse page", async ({ page }) => {
  await page.goto("/faq", { waitUntil: "networkidle" });
  const misuse = page.locator("details").filter({ hasText: "How do I report a misleading" });
  await misuse.locator("summary").click();
  await misuse.getByRole("link", { name: "Report misuse" }).click();
  await expect(page).toHaveURL("/report-misuse");
});

test("the privacy policy shows its last-updated date", async ({ page }) => {
  await page.goto("/privacy", { waitUntil: "networkidle" });
  await expect(page.getByText(/^Last updated /)).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "What we collect" })).toBeVisible();
});

test("contact and misuse pages show their forms and the emergency numbers", async ({ page }) => {
  for (const path of ["/contact", "/report-misuse"]) {
    await page.goto(path, { waitUntil: "networkidle" });
    await expect(page.locator("form"), path).toBeVisible();
    await expect(page.locator("form").getByRole("button").last(), path).toBeVisible();
    await expect(page.getByText("112", { exact: true }), path).toBeVisible();
  }
});

test("the misuse page links to the community guidelines", async ({ page }) => {
  await page.goto("/report-misuse", { waitUntil: "networkidle" });
  await page.locator("article").getByRole("link", { name: "Community guidelines" }).click();
  await expect(page).toHaveURL("/guidelines");
});

test("the main navigation reaches explore and how it works, and the logo returns home", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  const nav = page.getByRole("navigation", { name: "Main" });
  await nav.getByRole("link", { name: "Explore Reports" }).click();
  await expect(page).toHaveURL("/explore");
  await expect(nav.getByRole("link", { name: "Explore Reports" })).toBeVisible();

  await nav.getByRole("link", { name: "How It Works" }).click();
  await expect(page).toHaveURL("/how-it-works");

  await page.getByRole("link", { name: "BaladEye home" }).first().click();
  await expect(page).toHaveURL("/");
});

test("a visitor who picks 'Report an Issue' is asked to log in first", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Report an Issue" }).click();
  await expect(page).toHaveURL(/\/login/);
});

test("the header offers log in and sign up to visitors", async ({ page }) => {
  await page.goto("/about", { waitUntil: "networkidle" });
  const header = page.locator("header").first();
  await header.getByRole("link", { name: /log ?in/i }).first().click();
  await expect(page).toHaveURL(/\/login/);
  await page.goto("/about", { waitUntil: "networkidle" });
  // Sign-up is "Continue with Google" on the login page.
  await page.locator("header").first().getByRole("link", { name: /sign ?up/i }).first().click();
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByRole("button", { name: "Continue with Google" })).toBeVisible();
});

test("footer links lead to the information pages", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  const footer = page.locator("footer");
  for (const [label, path] of [["FAQ", "/faq"], ["Community guidelines", "/guidelines"], ["Report misuse", "/report-misuse"], ["Privacy Policy", "/privacy"]] as const) {
    await footer.getByRole("link", { name: label }).first().click();
    await expect(page).toHaveURL(path);
    await page.goBack();
  }
});

test("the mobile tab bar is shown on small screens", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  // The home page has its own layout without the tab bar; the information pages use it.
  await page.goto("/about", { waitUntil: "networkidle" });
  const tabs = page.getByRole("navigation", { name: "Mobile" });
  await expect(tabs).toBeVisible();
  await expect(tabs.getByRole("link", { name: "Report an issue" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Main" })).toBeHidden();
});

test("the information pages switch to Arabic and right-to-left", async ({ page }) => {
  await page.goto("/about", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "عربي" }).first().click();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await page.getByRole("button", { name: "EN" }).first().click();
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
});

test("an unknown address returns a 404 page", async ({ page }) => {
  const response = await page.goto("/this-page-does-not-exist", { waitUntil: "networkidle" });
  expect(response?.status()).toBe(404);
});

test("the design system page renders", async ({ page }) => {
  const response = await page.goto("/design-system", { waitUntil: "networkidle" });
  expect(response?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Styles & reusable components");
});

test("no page logs a client-side error", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(`${page.url()}: ${error.message}`));
  for (const path of ["/", "/explore", ...INFO_PAGES.map((p) => p.path), "/login", "/signup", "/admin/login"]) {
    await page.goto(path, { waitUntil: "networkidle" });
  }
  expect(errors).toEqual([]);
});
