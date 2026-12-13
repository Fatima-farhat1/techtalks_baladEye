/** TB-85: resident repair rating API. There is no rating screen, so this is API only. */
import { expect, test, type APIRequestContext } from "@playwright/test";
import { RatingModel } from "@/server/models/rating";
import { ReportModel } from "@/server/models/report";
import { apiAs } from "./helpers/auth";
import { resetDb } from "./helpers/db";
import { createReport, createUser } from "./helpers/factories";

let owner: APIRequestContext;
let admin: APIRequestContext;
let me: { id: string; name: string };

test.beforeAll(async ({ playwright }) => {
  await resetDb();
  me = await createUser({ email: "reporter@e2e.test" });
  await createUser({ email: "other@e2e.test" });
  await createUser({ email: "admin@e2e.test", role: "admin" });
  owner = await apiAs(playwright, "reporter@e2e.test");
  admin = await apiAs(playwright, "admin@e2e.test");
});

const resolved = () =>
  createReport({ status: "resolved", evidence: "approved", reporter: { id: me.id, name: me.name } });
const rate = (code: string, data: unknown, api = owner) =>
  api.post(`/api/reports/${code}/rating`, { data: data as object });
const ratingOf = async (code: string) => (await RatingModel.findOne({ reportCode: code }).lean()) ?? undefined;

test("the reporter rates a repair and reads it back", async ({ request }) => {
  const { code } = await resolved();
  const response = await rate(code, { stars: 5, comment: "  Fixed quickly.  " });
  expect(response.status()).toBe(201);
  expect(await response.json()).toMatchObject({ rating: { stars: 5, comment: "Fixed quickly." } });
  expect(await ratingOf(code)).toMatchObject({ stars: 5, comment: "Fixed quickly.", userId: me.id });

  const status = await (await owner.get(`/api/reports/${code}/rating`)).json();
  expect(status).toMatchObject({ eligible: true, rating: { stars: 5 } });
  // Not part of the public report data (the anonymous summary is GET /ratings, see ratings-summary.spec).
  expect(await (await request.get(`/api/public/reports/${code}`)).text()).not.toContain("Fixed quickly");
});

test("the comment is optional", async () => {
  for (const data of [{ stars: 1 }, { stars: 3, comment: "   " }]) {
    const { code } = await resolved();
    expect((await rate(code, data)).status()).toBe(201);
    expect((await ratingOf(code))?.comment).toBeUndefined();
  }
});

test("a rating can be updated", async () => {
  const { code } = await resolved();
  expect((await rate(code, { stars: 2 })).status()).toBe(201);
  expect((await rate(code, { stars: 5 })).status()).toBe(200);
  expect((await ratingOf(code))?.stars).toBe(5);
});

test("one user's simultaneous ratings: one document", async () => {
  const { code } = await resolved();
  const statuses = (await Promise.all([1, 2, 3, 4, 5].map((stars) => rate(code, { stars })))).map((r) => r.status());
  expect(statuses.sort()).toEqual([200, 200, 200, 200, 201]);
  expect(await RatingModel.countDocuments({ reportCode: code })).toBe(1);
});

test("input is validated", async () => {
  const { code } = await resolved();
  for (const data of [
    {},
    { stars: 0 },
    { stars: 6 },
    { stars: 3.5 },
    { stars: "5" },
    { stars: null },
    { stars: 4, comment: "x".repeat(501) },
    { stars: 4, comment: 12 },
    [5],
  ]) {
    const response = await rate(code, data);
    expect(response.status(), JSON.stringify(data).slice(0, 60)).toBe(400);
  }
  expect(await ratingOf(code)).toBeUndefined();
});

test("ineligible reports are refused", async () => {
  const { code } = await createReport({
    status: "in_progress",
    evidence: "pending",
    reporter: { id: me.id, name: me.name },
  });
  const response = await rate(code, { stars: 4 });
  expect(response.status()).toBe(409);
  expect((await response.json()).message).toContain("resolved");
  expect(await ratingOf(code)).toBeUndefined();
});

test("other residents and admins may rate; guests may not", async ({ playwright, request }) => {
  const { code } = await resolved();
  expect((await rate(code, { stars: 5 }, request)).status()).toBe(401);
  expect((await rate("BE-999999", { stars: 5 })).status()).toBe(404);
  expect(await RatingModel.countDocuments({ reportCode: code })).toBe(0);
  expect((await rate(code, { stars: 5 }, admin)).status()).toBe(201);
  const other = await apiAs(playwright, "other@e2e.test");
  expect((await rate(code, { stars: 5 }, other)).status()).toBe(201);
});

test("the whole journey: submit, approve, assign, verify, rate", async () => {
  const { code } = await createReport({ reporter: { id: me.id, name: me.name } });
  const adminPost = async (path: string, data?: object) =>
    expect((await admin.post(`/api/admin/${path}`, { data })).status(), path).toBe(200);

  await adminPost(`reports/${code}/approve`);
  await adminPost(`reports/${code}/assign`, { municipalityId: "m-beirut" });
  expect((await rate(code, { stars: 5 })).status()).toBe(409);
  // The municipality's upload is TB-82: add the evidence directly.
  await ReportModel.updateOne(
    { code },
    {
      evidence: {
        status: "pending",
        photoFileId: "000000000000000000000000",
        comment: "Done",
        submittedAt: new Date(),
        submittedBy: { id: "m-beirut", name: "Beirut Municipality" },
      },
    },
  );
  await adminPost(`evidence/${code}/approve`);
  expect((await rate(code, { stars: 5 })).status()).toBe(201);
});
