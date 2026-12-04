import { expect, test, type APIRequestContext } from "@playwright/test";
import { ReportModel } from "@/server/models/report";
import { apiAs } from "./helpers/auth";
import { resetDb } from "./helpers/db";
import { createReport, createUser } from "./helpers/factories";

const listPath = "/api/municipality/reports";
let beirut: APIRequestContext;
let tripoli: APIRequestContext;
let resident: APIRequestContext;
let unlinked: APIRequestContext;

test.beforeAll(async ({ playwright }) => {
  await resetDb();
  await Promise.all([
    createUser({ email: "beirut@e2e.test", role: "municipality", municipalityId: "m-beirut" }),
    createUser({ email: "tripoli@e2e.test", role: "municipality", municipalityId: "m-tripoli" }),
    createUser({ email: "resident@e2e.test" }),
    createUser({ email: "unlinked@e2e.test", role: "municipality" }),
  ]);
  [beirut, tripoli, resident, unlinked] = await Promise.all(
    ["beirut", "tripoli", "resident", "unlinked"].map((name) => apiAs(playwright, `${name}@e2e.test`)),
  );
});

test.afterAll(async () => {
  await Promise.all([beirut?.dispose(), tripoli?.dispose(), resident?.dispose(), unlinked?.dispose()]);
});

test("the list requires a municipality account with an assignment scope", async ({ request }) => {
  expect((await request.get(listPath)).status()).toBe(401);
  expect((await resident.get(listPath)).status()).toBe(403);
  expect((await unlinked.get(listPath)).status()).toBe(403);
});

test("lists only the municipality's active assignments, newest first", async () => {
  const older = await createReport({ status: "resolved", submittedAt: "2026-11-21" });
  const newer = await createReport({ status: "in_progress", evidence: "pending", submittedAt: "2026-11-22" });
  const other = await createReport({ status: "in_progress" });
  await ReportModel.updateOne({ code: other.code }, { $set: { "assignment.municipalityId": "m-tripoli" } });
  await createReport({ status: "approved", assigned: false });
  await createReport({ status: "under_review", assigned: true });

  const response = await beirut.get(listPath);
  expect(response.status()).toBe(200);
  expect(await response.json()).toMatchObject([
    { id: newer.code, code: newer.code, status: "waiting_confirmation", assignedToMunicipality: true },
    { id: older.code, code: older.code, status: "resolved", assignedToMunicipality: true },
  ]);
  const otherResponse = await tripoli.get(listPath);
  expect(otherResponse.status()).toBe(200);
  expect(await otherResponse.json()).toMatchObject([{ id: other.code }]);
});

test("only the assigned municipality can open a report and its pending evidence", async ({ request }) => {
  const { code } = await createReport({ status: "in_progress", evidence: "pending" });
  const detailsPath = `/api/reports/${code}`;
  const evidencePath = `${detailsPath}/evidence-photo`;
  const details = await beirut.get(detailsPath);
  expect(details.status()).toBe(200);
  const report = await details.json();
  expect(report).toMatchObject({ id: code, status: "waiting_confirmation", repairEvidence: { status: "pending" } });
  expect(report).not.toHaveProperty("reporter");
  const evidence = await beirut.get(evidencePath);
  expect(evidence.status()).toBe(200);
  expect(evidence.headers()["content-type"]).toBe("image/jpeg");
  expect(evidence.headers()["cache-control"]).toBe("private, no-store");

  expect((await request.get(detailsPath)).status()).toBe(401);
  for (const client of [tripoli, unlinked]) {
    expect((await client.get(detailsPath)).status()).toBe(404);
    expect((await client.get(evidencePath)).status()).toBe(404);
  }
  expect((await request.get(evidencePath)).status()).toBe(404);

  await ReportModel.updateOne({ code }, { $set: { status: "under_review" } });
  expect((await beirut.get(detailsPath)).status()).toBe(404);
  expect((await beirut.get(evidencePath)).status()).toBe(404);
});
