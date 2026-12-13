/** TB-86: repair rating eligibility. API only: there is no rating screen. */
import { expect, test, type APIRequestContext } from "@playwright/test";
import { RatingModel } from "@/server/models/rating";
import { apiAs } from "./helpers/auth";
import { resetDb } from "./helpers/db";
import { createReport, createUser } from "./helpers/factories";

let owner: APIRequestContext;
let me: { id: string; name: string };

test.beforeAll(async ({ playwright }) => {
  await resetDb();
  me = await createUser({ email: "reporter@e2e.test" });
  await createUser({ email: "other@e2e.test" });
  await createUser({ email: "admin@e2e.test", role: "admin" });
  await createUser({ email: "municipality@e2e.test", role: "municipality" });
  owner = await apiAs(playwright, "reporter@e2e.test");
});

type Input = Parameters<typeof createReport>[0];
const mine = (input: Input) => createReport({ ...input, reporter: { id: me.id, name: me.name } });
const ratingOf = async (code: string) => {
  const response = await owner.get(`/api/reports/${code}/rating`);
  expect(response.status()).toBe(200);
  return response.json();
};

test("a resolved report with approved evidence can be rated by its reporter", async () => {
  const { code } = await mine({ status: "resolved", evidence: "approved" });
  expect(await ratingOf(code)).toEqual({ eligible: true, rating: null });
});

const notResolved: Input[] = [
  { status: "pending" },
  { status: "under_review" },
  { status: "approved" },
  { status: "rejected" },
  { status: "in_progress" },
  { status: "in_progress", evidence: "pending" },
  { status: "in_progress", evidence: "rejected" },
  { status: "under_review", evidence: "approved" }, // unpublished after being resolved
];

test("unresolved reports cannot be rated", async () => {
  for (const input of notResolved) {
    const { code } = await mine(input);
    expect(await ratingOf(code), JSON.stringify(input)).toEqual({
      eligible: false,
      reason: "You can rate a repair once the report is resolved.",
      rating: null,
    });
  }
});

test("resolved reports without approved evidence cannot be rated", async () => {
  for (const evidence of [undefined, "pending", "rejected"] as const) {
    const { code } = await mine({ status: "resolved", evidence });
    expect(await ratingOf(code), String(evidence)).toMatchObject({
      eligible: false,
      reason: "This report has no approved repair evidence.",
    });
  }
});

test("an existing rating is returned and the report stays eligible", async () => {
  const { code } = await mine({ status: "resolved", evidence: "approved" });
  await RatingModel.create({ reportCode: code, userId: me.id, stars: 4, comment: "Good job" });
  expect(await ratingOf(code)).toMatchObject({ eligible: true, rating: { stars: 4, comment: "Good job" } });
});

test("any resident or admin may ask; municipality staff may not", async ({ playwright, request }) => {
  const { code } = await mine({ status: "resolved", evidence: "approved" });
  const path = `/api/reports/${code}/rating`;
  expect((await request.get(path)).status()).toBe(401);
  for (const email of ["other@e2e.test", "admin@e2e.test"]) {
    const api = await apiAs(playwright, email);
    expect(await (await api.get(path)).json(), email).toEqual({ eligible: true, rating: null });
  }
  const crew = await apiAs(playwright, "municipality@e2e.test");
  expect((await crew.get(path)).status()).toBe(403);
  expect((await owner.get("/api/reports/BE-999999/rating")).status()).toBe(404);
});
