/**
 * TB-83: admin repair verification API. Real evidence uploads belong to TB-82,
 * so these tests insert evidence directly. (The admin screens are covered by TB-38.)
 */
import { expect, test, type APIRequestContext } from "@playwright/test";
import { apiAs } from "./helpers/auth";
import { resetDb } from "./helpers/db";
import { createReport, createUser } from "./helpers/factories";

let admin: APIRequestContext;
let owner: APIRequestContext;
let other: APIRequestContext;
const code: Record<"pending" | "approved" | "rejected" | "unpublished" | "none", string> = {} as never;

test.beforeAll(async ({ playwright }) => {
  await resetDb();
  await createUser({ email: "admin@e2e.test", role: "admin" });
  const me = await createUser({ email: "reporter@e2e.test" });
  await createUser({ email: "other@e2e.test" });
  const mine = { reporter: { id: me.id, name: me.name }, photo: true };
  code.pending = (await createReport({ ...mine, title: "Pending evidence", status: "in_progress", evidence: "pending" })).code;
  code.approved = (await createReport({ ...mine, title: "Approved evidence", status: "resolved", evidence: "approved" })).code;
  code.rejected = (await createReport({ ...mine, title: "Rejected evidence", status: "in_progress", evidence: "rejected" })).code;
  code.unpublished = (await createReport({ ...mine, title: "Unpublished", status: "under_review", evidence: "pending" })).code;
  code.none = (await createReport({ ...mine, title: "No evidence", status: "in_progress" })).code;
  admin = await apiAs(playwright, "admin@e2e.test");
  owner = await apiAs(playwright, "reporter@e2e.test");
  other = await apiAs(playwright, "other@e2e.test");
});

const titles = async (query: string) => {
  const response = await admin.get(`/api/admin/evidence${query}`);
  expect(response.status(), query).toBe(200);
  return (await response.json()).map((r: { title: string }) => r.title).sort();
};

test("lists evidence by verification status", async () => {
  expect(await titles("?status=pending")).toEqual(["Pending evidence"]);
  expect(await titles("?status=approved")).toEqual(["Approved evidence"]);
  expect(await titles("?status=rejected")).toEqual(["Rejected evidence"]);
  expect(await titles("?status=approved,rejected")).toEqual(["Approved evidence", "Rejected evidence"]);
  expect(await titles("")).toEqual(["Approved evidence", "Pending evidence", "Rejected evidence"]);
  expect((await admin.get("/api/admin/evidence?status=resolved")).status()).toBe(400);
});

test("returns one request with everything needed to verify it", async () => {
  const response = await admin.get(`/api/admin/evidence/${code.pending}`);
  expect(response.status()).toBe(200);
  const report = await response.json();
  expect(report.evidence).toMatchObject({
    status: "pending",
    submittedBy: "Beirut Municipality",
    comment: "Repaired this morning.",
  });
  expect(report.assignment.municipalityId).toBe("m-beirut");
  for (const url of [report.imageUrl, report.evidence.afterPhotoUrl]) {
    const photo = await admin.get(url);
    expect(photo.status(), url).toBe(200);
    expect(photo.headers()["content-type"]).toBe("image/jpeg");
  }
  expect((await admin.get(`/api/admin/evidence/${code.none}`)).status()).toBe(404);
  expect((await admin.get("/api/admin/evidence/BE-999999")).status()).toBe(404);
});

test("after-repair photos are public only once approved", async ({ request }) => {
  const photo = (api: APIRequestContext, key: keyof typeof code) => api.get(`/api/reports/${code[key]}/evidence-photo`);
  for (const key of ["pending", "rejected", "unpublished"] as const) {
    expect((await photo(request, key)).status(), `anonymous ${key}`).toBe(404);
    expect((await photo(other, key)).status(), `other ${key}`).toBe(404);
    expect((await photo(owner, key)).status(), `owner ${key}`).toBe(200);
    expect((await photo(admin, key)).status(), `admin ${key}`).toBe(200);
  }
  const published = await photo(request, "approved");
  expect(published.status()).toBe(200);
  expect(published.headers()["cache-control"]).toContain("public");
  expect((await photo(admin, "none")).status()).toBe(404);
});

test("the verification API is for admins only", async ({ request }) => {
  for (const path of ["/api/admin/evidence", `/api/admin/evidence/${code.pending}`]) {
    expect((await request.get(path)).status()).toBe(401);
    expect((await owner.get(path)).status()).toBe(403);
  }
});
