/** TB-76: report assignment to a municipality. (The admin screens are covered by TB-38.) */
import { expect, test, type APIRequestContext } from "@playwright/test";
import { ReportModel } from "@/server/models/report";
import { apiAs } from "./helpers/auth";
import { countPhotos, resetDb } from "./helpers/db";
import { createReport, createUser } from "./helpers/factories";

let admin: APIRequestContext;
let me: { id: string; name: string };

test.beforeAll(async ({ playwright }) => {
  await resetDb();
  await createUser({ email: "admin@e2e.test", role: "admin" });
  me = await createUser({ email: "reporter@e2e.test" });
  admin = await apiAs(playwright, "admin@e2e.test");
});

const assign = (code: string, municipalityId = "m-tripoli") =>
  admin.post(`/api/admin/reports/${code}/assign`, { data: { municipalityId } });
const stored = (code: string) => ReportModel.findOne({ code }).orFail().lean();

test("lists the municipalities", async () => {
  const response = await admin.get("/api/admin/municipalities");
  expect(response.status()).toBe(200);
  expect(await response.json()).toContainEqual({ id: "m-tripoli", name: "Tripoli Municipality", cities: ["Tripoli"] });
});

test("assigns an approved report and starts progress", async ({ playwright }) => {
  const { code } = await createReport({ status: "approved", reporter: { id: me.id, name: me.name } });
  const response = await assign(code);
  expect(response.status()).toBe(200);
  expect((await response.json()).message).toContain("Tripoli Municipality");

  const report = await stored(code);
  expect(report).toMatchObject({ status: "in_progress", assignment: { municipalityId: "m-tripoli" } });
  expect(report.history.at(-1)).toMatchObject({ event: "assigned", note: "Assigned to Tripoli Municipality" });

  const resident = await apiAs(playwright, "reporter@e2e.test");
  const seen = await (await resident.get(`/api/reports/${code}`)).json();
  expect(seen).toMatchObject({ status: "in_progress", assignedToMunicipality: true });
});

test("refuses unknown municipalities", async () => {
  const { code } = await createReport({ status: "approved" });
  const bodies = [{ municipalityId: "m-nowhere" }, { municipalityId: "" }, {}, { municipalityId: 5 }, { municipalityId: { $ne: null } }];
  for (const data of bodies) {
    const response = await admin.post(`/api/admin/reports/${code}/assign`, { data });
    expect(response.status(), JSON.stringify(data)).toBe(400);
    expect((await response.json()).message).toBe("Choose a municipality first.");
  }
  expect((await stored(code)).status).toBe("approved");
});

test("only approved reports can be assigned", async () => {
  for (const status of ["pending", "under_review", "in_progress", "resolved", "rejected"] as const) {
    const { code } = await createReport({ status });
    expect((await assign(code)).status(), status).toBe(409);
    expect((await stored(code)).status).toBe(status);
  }
  expect((await assign("BE-999999")).status()).toBe(404);
});

test("simultaneous assignments: exactly one wins", async () => {
  const { code } = await createReport({ status: "approved" });
  const statuses = (await Promise.all([assign(code, "m-beirut"), assign(code, "m-sidon")])).map((r) => r.status());
  expect(statuses.sort()).toEqual([200, 409]);
  expect((await stored(code)).history.filter((h) => h.event === "assigned")).toHaveLength(1);
});

test("clears evidence left from an earlier assignment", async () => {
  const { code } = await createReport({ status: "approved", evidence: "pending" });
  const before = await countPhotos();
  expect((await assign(code)).status()).toBe(200);
  expect((await stored(code)).evidence).toBeUndefined();
  expect(await countPhotos()).toBe(before - 1);
});

test("only admins can assign", async ({ playwright, request }) => {
  const { code } = await createReport({ status: "approved" });
  const resident = await apiAs(playwright, "reporter@e2e.test");
  const data = { municipalityId: "m-beirut" };
  expect((await request.post(`/api/admin/reports/${code}/assign`, { data })).status()).toBe(401);
  expect((await resident.post(`/api/admin/reports/${code}/assign`, { data })).status()).toBe(403);
  expect((await request.get("/api/admin/municipalities")).status()).toBe(401);
});
