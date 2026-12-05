/**
 * English -> Arabic auto-translation with DeepL, cached in MongoDB. The app talks to
 * helpers/fake-deepl.ts here, never to the real DeepL.
 */
import { expect, test, type APIRequestContext } from "@playwright/test";
import { TranslationModel } from "@/server/models/translation";
import { RateLimitModel } from "@/server/models/rate-limit";
import { translateTexts } from "@/server/services/translate";
import { E2E } from "./env";
import { apiAs, loginAs } from "./helpers/auth";
import { resetDb } from "./helpers/db";
import { FAKE_PREFIX } from "./helpers/fake-deepl";
import { createReport, createUser } from "./helpers/factories";

const ar = (text: string) => FAKE_PREFIX + text;
const deeplCalls = async (request: APIRequestContext) =>
  ((await (await request.get(`${E2E.deeplUrl}/calls`)).json()) as { calls: string[][] }).calls;

let owner: APIRequestContext;
let me: { id: string; name: string };

test.beforeAll(async ({ playwright }) => {
  await resetDb();
  me = await createUser({ email: "reporter@e2e.test" });
  await createUser({ email: "admin@e2e.test", role: "admin" });
  owner = await apiAs(playwright, "reporter@e2e.test");
});

test.beforeEach(async ({ request }) => {
  await Promise.all([TranslationModel.deleteMany({}), RateLimitModel.deleteMany({})]);
  await request.post(`${E2E.deeplUrl}/reset`);
});

/** Each test is its own visitor, so the daily allowance doesn't leak between tests. */
const translate = (request: APIRequestContext, texts: unknown, ip = `10.0.0.${Math.floor(Math.random() * 250)}`) =>
  request.post("/api/translate", { data: { texts }, headers: { "x-forwarded-for": ip } });

test("interface text is translated once, then served from MongoDB", async ({ request }) => {
  const first = await translate(request, ["Original photo", "Details", "Original photo"]);
  expect(first.status()).toBe(200);
  expect(await first.json()).toEqual({ translations: { "Original photo": ar("Original photo"), Details: ar("Details") } });
  expect(await deeplCalls(request)).toEqual([["Original photo", "Details"]]);
  expect(await TranslationModel.countDocuments()).toBe(2);

  // A second visitor gets the cached text: DeepL is not called again.
  const second = await translate(request, ["Details"], "10.9.9.9");
  expect((await second.json()).translations).toEqual({ Details: ar("Details") });
  expect(await deeplCalls(request)).toHaveLength(1);
});

test("input is limited and validated", async ({ request }) => {
  for (const texts of [[], "Details", [42], [""], ["x".repeat(301)], Array.from({ length: 51 }, (_, i) => `Text ${i}`)]) {
    expect((await translate(request, texts)).status(), JSON.stringify(texts).slice(0, 40)).toBe(400);
  }
  expect(await deeplCalls(request)).toHaveLength(0);
});

test("each visitor has a daily allowance for new text; cached text stays free", async ({ request }) => {
  const ip = "10.1.1.1";
  const long = (n: number) => `${"Long sentence ".repeat(20).slice(0, 280)} ${n}`;
  expect(Object.keys((await (await translate(request, [long(1)], ip)).json()).translations)).toHaveLength(1);
  // 400 characters a day in the test run: the second long text is over the limit.
  const refused = await translate(request, [long(2)], ip);
  expect(refused.status()).toBe(200);
  expect((await refused.json()).translations).toEqual({});
  expect(await deeplCalls(request)).toHaveLength(1);

  // Already-translated text is still served, and other visitors are unaffected.
  expect(Object.keys((await (await translate(request, [long(1)], ip)).json()).translations)).toHaveLength(1);
  expect(Object.keys((await (await translate(request, [long(2)], "10.2.2.2")).json()).translations)).toHaveLength(1);
});

test("when DeepL fails, nothing is cached and the text stays English", async ({ request }) => {
  const response = await translate(request, ["FAIL_DEEPL please"]);
  expect(response.status()).toBe(200);
  expect((await response.json()).translations).toEqual({});
  expect(await TranslationModel.countDocuments()).toBe(0);
});

test("without DEEPL_API_KEY nothing new is translated", async ({ request }) => {
  // The service, called directly in this process, first with the same settings as the app...
  process.env.DEEPL_API_URL = `${E2E.deeplUrl}/v2/translate`;
  process.env.DEEPL_API_KEY = "e2e-fake-key:fx";
  expect(await translateTexts(["Hello there"])).toEqual({ "Hello there": ar("Hello there") });

  // ...then with no key: cached text is still served, new text is not sent anywhere.
  delete process.env.DEEPL_API_KEY;
  expect(await translateTexts(["Hello there", "Good morning"])).toEqual({ "Hello there": ar("Hello there") });
  expect(await deeplCalls(request)).toEqual([["Hello there"]]);
});

test("report content is translated for those who may see it", async ({ request }) => {
  const pub = await createReport({ title: "Deep pothole", status: "approved" });
  const response = await request.get(`/api/reports/${pub.code}/translation`);
  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual({
    title: ar("Deep pothole"),
    description: ar("A description that is long enough to be valid."),
    address: ar("Main Street, Beirut"),
    location: ar("Main Street"),
    rejection: "",
    translated: true,
  });

  // A private report: only the reporter (and admins).
  const pending = await createReport({ title: "My pending report", reporter: { id: me.id, name: me.name } });
  expect((await request.get(`/api/reports/${pending.code}/translation`)).status()).toBe(404);
  expect((await owner.get(`/api/reports/${pending.code}/translation`)).status()).toBe(200);
  expect((await request.get("/api/reports/BE-999999/translation")).status()).toBe(404);
});

test("text a resident wrote in Arabic is kept as written", async ({ request }) => {
  const { code } = await createReport({ title: "حفرة كبيرة", status: "approved" });
  const body = await (await request.get(`/api/reports/${code}/translation`)).json();
  expect(body.title).toBe("حفرة كبيرة");
});

test("in Arabic, the report page shows translated labels and content", async ({ page }) => {
  const { code } = await createReport({ title: "Streetlight out on the corner", status: "approved" });
  await page.goto(`/explore/${code}`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "عربي" }).first().click();

  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  // Hand-written dictionary entry: no machine translation.
  await expect(page.getByRole("button", { name: "رجوع" })).toBeVisible();
  // Interface text now all has dictionary entries (item 5); the resident's own words are
  // machine translated.
  await expect(page.getByRole("heading", { name: "التفاصيل" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(ar("Streetlight out on the corner"));
  await expect(page.getByText(ar("A description that is long enough to be valid."))).toBeVisible();

  // Back to English restores the original text.
  await page.getByRole("button", { name: "EN" }).first().click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Streetlight out on the corner");
  await expect(page.getByRole("heading", { name: "Details" })).toBeVisible();
});

test("in Arabic, a resident sees their own private report translated", async ({ page }) => {
  const { code } = await createReport({ title: "Water leak under my building", reporter: { id: me.id, name: me.name } });
  await loginAs(page, "reporter@e2e.test", "resident");
  await page.goto(`/report/${code}`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "عربي" }).first().click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(ar("Water leak under my building"));
});
