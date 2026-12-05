/**
 * Item 5: the public, auth, resident and admin screens are in Arabic when Arabic is chosen,
 * from the hand-written dictionary (no machine translation of interface text), and report
 * lists translate their reports' text with one request.
 */
import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";
import { FlagModel } from "@/server/models/flag";
import { MessageModel } from "@/server/models/message";
import { ReportModel } from "@/server/models/report";
import { E2E } from "./env";
import { googleSignIn, loginAs } from "./helpers/auth";
import { resetDb } from "./helpers/db";
import { createReport, createUser } from "./helpers/factories";

/**
 * Words that may stay in Latin letters: the brand, report ids, file types, the "EN" language
 * button, email addresses and @usernames (people choose their own). Dates must be in Arabic too.
 */
const ALLOWED = /\b(BaladEye|BE-\d+|Google|JPG|PNG|EN|NEXT_PUBLIC_GOOGLE_MAPS_API_KEY)\b|[\w.+-]+@[\w.-]+|@[a-z0-9_]+/g;

/** Arabic report text, so the pages hold nothing English that people wrote. */
const ARABIC_REPORT = {
  description: "حفرة كبيرة في وسط الطريق قرب المدرسة منذ أسبوعين.",
  address: "شارع الحمرا، بيروت",
};

let reporter: { id: string; name: string };
const codes: Record<string, string> = {};

test.beforeAll(async () => {
  await resetDb();
  reporter = await createUser({ email: "rana@e2e.test", fullName: "رنا حداد", usernameAr: "رنا_حداد" });
  await createUser({ email: "admin@e2e.test", role: "admin", fullName: "سامي المشرف", usernameAr: "سامي" });
  const make = async (key: string, input: Parameters<typeof createReport>[0]) => {
    const { code } = await createReport({ title: "حفرة في الطريق", reporter, ...input });
    // People's own words are shown as written: make them Arabic so only interface text is checked.
    await ReportModel.updateOne(
      { code },
      {
        ...ARABIC_REPORT,
        ...(input?.evidence && { "evidence.comment": "تم الإصلاح هذا الصباح.", "evidence.submittedBy.name": "بلدية بيروت" }),
        ...(input?.status === "rejected" && { "rejection.message": "تم الإبلاغ عنه سابقًا.", "rejection.by.name": "سامي" }),
        ...(input?.status !== "pending" && input?.status && { "assignment.by.name": "سامي" }),
      },
    );
    codes[key] = code;
  };
  await make("pending", {});
  await make("approved", { status: "approved", photo: true });
  await make("evidence", { status: "in_progress", evidence: "pending", photo: true });
  await make("resolved", { status: "resolved" });
  await make("rejected", { status: "rejected" });
  await FlagModel.create({ reportCode: codes.approved, reason: "Duplicate or spam", details: "مكرر", count: 1, flaggedAt: new Date(), status: "open" });
  await MessageModel.create({ kind: "contact", name: "سامي", email: "sami@e2e.test", subject: "Other", body: "سؤال عن الخريطة." });
});

/** Visits each path in Arabic; fails on interface text sent for machine translation or left in English. */
async function checkArabic(page: Page, paths: string[]) {
  const machine: string[] = [];
  page.on("request", (r) => {
    if (r.url().endsWith("/api/translate")) machine.push(...((r.postDataJSON() as { texts: string[] }).texts ?? []));
  });
  await page.evaluate(() => localStorage.setItem("baladeye.lang", "ar"));
  const problems: string[] = [];
  for (const path of paths) {
    await page.goto(path, { waitUntil: "networkidle" });
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    const text = (await page.locator("body").innerText()).replace(ALLOWED, " ");
    const english = [...new Set(text.split("\n").filter((line) => /[A-Za-z]{2,}/.test(line)))];
    if (english.length) problems.push(`${path}:\n    ${english.join("\n    ")}`);
  }
  expect(problems, "English left on the page").toEqual([]);
  expect([...new Set(machine)], "interface text without a dictionary entry").toEqual([]);
}

test("every English string in the code has a hand-written Arabic entry", () => {
  for (const args of [[], ["--unwrapped"]]) {
    const run = () => execFileSync(process.execPath, ["--import", "tsx", "scripts/check-i18n.ts", ...args], { encoding: "utf8" });
    expect(run, `check-i18n ${args.join(" ")}`).not.toThrow();
  }
});

test("public and sign-in pages are in Arabic", async ({ page }) => {
  await page.goto("/login", { waitUntil: "networkidle" });
  await checkArabic(page, [
    "/",
    "/explore",
    `/explore/${codes.approved}`,
    `/explore/${codes.resolved}`,
    "/about",
    "/how-it-works",
    "/faq",
    "/guidelines",
    "/privacy",
    "/contact",
    "/report-misuse",
    "/login",
    "/signup",
    "/admin/login",
  ]);
});

test("resident pages are in Arabic", async ({ page }) => {
  await loginAs(page, "rana@e2e.test", "resident");
  await checkArabic(page, [
    "/dashboard",
    "/my-reports",
    "/report/new",
    `/report/${codes.pending}`,
    `/report/${codes.rejected}`,
    `/report/${codes.resolved}`,
    `/report/${codes.pending}/submitted`,
  ]);
});

test("the admin console is in Arabic", async ({ page }) => {
  await loginAs(page, "admin@e2e.test", "admin");
  await checkArabic(page, [
    "/admin",
    "/admin/reviews",
    "/admin/reviews?tab=rejected",
    `/admin/reviews/${codes.pending}`,
    "/admin/assignments",
    "/admin/evidence",
    `/admin/evidence/${codes.evidence}`,
    "/admin/flagged",
    "/admin/messages",
    "/admin/staff",
  ]);
});

test("the username step after the first Google sign-in is in Arabic", async ({ page }) => {
  await googleSignIn(page.request, "newcomer@e2e.test", { name: "نادين خوري" });
  await page.goto("/login", { waitUntil: "networkidle" });
  await checkArabic(page, ["/welcome"]);
});

test("a list translates its reports' text with one request", async ({ page, request }) => {
  await resetDb();
  for (let i = 0; i < 6; i++) await createReport({ title: `Broken light number ${i}`, status: "approved" });
  await request.post(`${E2E.deeplUrl}/reset`);

  const single: string[] = [];
  const batched: string[][] = [];
  page.on("request", (r) => {
    if (/\/api\/reports\/[^/]+\/translation$/.test(r.url())) single.push(r.url());
    if (r.url().endsWith("/api/reports/translations")) batched.push((r.postDataJSON() as { ids: string[] }).ids);
  });
  await page.goto("/login", { waitUntil: "networkidle" });
  await page.evaluate(() => localStorage.setItem("baladeye.lang", "ar"));
  await page.goto("/explore", { waitUntil: "networkidle" });

  await expect(page.getByText("عربي: Broken light number 3").first()).toBeVisible();
  expect(single).toEqual([]);
  expect(batched).toHaveLength(1);
  expect(batched[0].length).toBeGreaterThanOrEqual(6);
});

test("addresses and moderators' messages are translated too", async ({ page }) => {
  await resetDb();
  const owner = await createUser({ email: "rami@e2e.test", fullName: "رامي" });
  const { code } = await createReport({ title: "حفرة", status: "rejected", reporter: owner });
  await ReportModel.updateOne(
    { code },
    { description: "حفرة عميقة قرب المدرسة.", address: "Bliss Street, Beirut", "rejection.message": "Already reported last week." },
  );
  await loginAs(page, "rami@e2e.test", "resident");
  await page.evaluate(() => localStorage.setItem("baladeye.lang", "ar"));
  for (const path of ["/my-reports", `/report/${code}`]) {
    await page.goto(path, { waitUntil: "networkidle" });
    await expect(page.getByText("عربي: Already reported last week.").first()).toBeVisible();
    await expect(page.getByText(/عربي: Bliss Street/).first()).toBeVisible();
    await expect(page.getByText("Bliss Street, Beirut", { exact: true })).toHaveCount(0);
  }
});

test("the batch endpoint follows the report access rules", async ({ request, playwright }) => {
  await resetDb();
  const owner = await createUser({ email: "owner@e2e.test" });
  const pub = await createReport({ title: "Public one", status: "approved" });
  const hidden = await createReport({ title: "Pending one", reporter: owner });
  const body = (r: Awaited<ReturnType<typeof request.post>>) => r.json() as Promise<Record<string, { title: string }>>;

  const guest = await body(await request.post("/api/reports/translations", { data: { ids: [pub.code, hidden.code, "BE-999999"] } }));
  expect(Object.keys(guest)).toEqual([pub.code]);
  expect(guest[pub.code].title).toBe("عربي: Public one");

  const api = await playwright.request.newContext({ baseURL: E2E.baseURL });
  await googleSignIn(api, "owner@e2e.test");
  const mine = await body(await api.post("/api/reports/translations", { data: { ids: [hidden.code.toLowerCase()] } }));
  expect(Object.keys(mine)).toEqual([hidden.code]);
  await api.dispose();

  for (const data of [{}, { ids: [] }, { ids: ["nope"] }, { ids: Array(51).fill(pub.code) }]) {
    expect((await request.post("/api/reports/translations", { data })).status(), JSON.stringify(data)).toBe(400);
  }
});
