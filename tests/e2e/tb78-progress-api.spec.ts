/** Database-backed API tests: retained for later, excluded from the no-database logic config. */
import { expect, test, type APIRequestContext } from "@playwright/test";
import { ReportModel } from "@/server/models/report";
import { apiAs } from "./helpers/auth";
import { resetDb } from "./helpers/db";
import { createReport, createUser } from "./helpers/factories";

const clients: Record<string, APIRequestContext> = {};
let staffId: string;
const body = { status: "in_progress", note: "  Crew started repairs  " };
const endpoint = (code: string) => `/api/reports/${code}/status`;

test.beforeAll(async ({ playwright }) => {
  await resetDb();
  const staff = await createUser({ email: "progress@e2e.test", role: "municipality", municipalityId: "m-beirut" });
  staffId = staff.id;
  await createUser({ email: "other-progress@e2e.test", role: "municipality", municipalityId: "m-tripoli" });
  await createUser({ email: "resident-progress@e2e.test" });
  await createUser({ email: "admin-progress@e2e.test", role: "admin" });
  await createUser({ email: "unlinked-progress@e2e.test", role: "municipality" });
  for (const name of ["progress", "other-progress", "resident-progress", "admin-progress", "unlinked-progress"]) {
    clients[name] = await apiAs(playwright, `${name}@e2e.test`);
  }
});
test.afterAll(async () => { await Promise.all(Object.values(clients).map(client => client.dispose())); });

test("updating progress requires linked municipality staff", async ({ request }) => {
  const { code } = await createReport({ status: "in_progress", assigned: true });
  expect((await request.patch(endpoint(code), { data: body })).status()).toBe(401);
  for (const name of ["resident-progress", "admin-progress", "unlinked-progress"]) {
    expect((await clients[name].patch(endpoint(code), { data: body })).status()).toBe(403);
  }
  expect((await ReportModel.findOne({ code }).orFail().lean()).status).toBe("in_progress");
});

test("assigned staff add an attributed progress note to ongoing work", async () => {
  const { code } = await createReport({ status: "in_progress", assigned: true });
  const response = await clients.progress.patch(endpoint(code), { data: body });
  expect(response.status()).toBe(200);
  const visible = await response.json();
  expect(visible.status).toBe("in_progress"); expect(visible).not.toHaveProperty("reporter");
  expect(visible.history.at(-1)).toMatchObject({ status: "in_progress", comment: "Crew started repairs" });
  const saved = await ReportModel.findOne({ code }).orFail().lean();
  expect(saved.history.at(-1)).toMatchObject({ event: "progress", status: "in_progress", note: "Crew started repairs", by: { id: staffId, role: "municipality" } });
  expect((await clients.progress.patch(endpoint(code), { data: { status: "in_progress" } })).status()).toBe(400);
  expect((await ReportModel.findOne({ code }).orFail().lean()).history.filter(event => event.event === "progress")).toHaveLength(1);
});

test("ownership, state and validation prevent unauthorized changes", async () => {
  const { code } = await createReport({ status: "in_progress", assigned: true });
  expect((await clients["other-progress"].patch(endpoint(code), { data: body })).status()).toBe(404);
  for (const invalid of [{ status: "resolved" }, { status: "in_progress", note: "x".repeat(201) }, { ...body, municipalityId: "m-tripoli" }]) {
    expect((await clients.progress.patch(endpoint(code), { data: invalid })).status()).toBe(400);
  }
  expect((await ReportModel.findOne({ code }).orFail().lean()).status).toBe("in_progress");
  for (const status of ["pending", "under_review", "rejected", "resolved"] as const) {
    const row = await createReport({ status, assigned: true });
    const expected = ["pending", "under_review", "rejected"].includes(status) ? 404 : 409;
    expect((await clients.progress.patch(endpoint(row.code), { data: body })).status()).toBe(expected);
  }
});

test("simultaneous progress notes are both retained", async () => {
  const { code } = await createReport({ status: "in_progress", assigned: true });
  const responses = await Promise.all([clients.progress.patch(endpoint(code), { data: { ...body, note: "Site cleared" } }), clients.progress.patch(endpoint(code), { data: { ...body, note: "Equipment arrived" } })]);
  expect(responses.map(response => response.status()).sort()).toEqual([200, 200]);
  const history = (await ReportModel.findOne({ code }).orFail().lean()).history.filter(event => event.event === "progress");
  expect(history).toHaveLength(2);
  expect(history.map(entry => entry.note).sort()).toEqual(["Equipment arrived", "Site cleared"]);
});
