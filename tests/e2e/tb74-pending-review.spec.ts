/** TB-74: pending reports review API. (The admin screens are covered by TB-38.) */
import { expect, test, type APIRequestContext } from "@playwright/test";
import { FlagModel } from "@/server/models/flag";
import { apiAs } from "./helpers/auth";
import { resetDb } from "./helpers/db";
import { createReport, createUser } from "./helpers/factories";

let admin: APIRequestContext;
let pendingId: string;

test.beforeAll(async ({ playwright }) => {
  await resetDb();
  await createUser({ email: "admin@e2e.test", role: "admin" });
  await createUser({ email: "resident@e2e.test" });
  await createUser({ email: "municipality@e2e.test", role: "municipality" });
  pendingId = (await createReport({ title: "Old pending", submittedAt: "2026-11-01T09:00:00Z", photo: true })).code;
  await createReport({ title: "New pending", category: "water", submittedAt: "2026-11-25T09:00:00Z" });
  await createReport({ title: "Being reviewed", status: "under_review", submittedAt: "2026-11-10T09:00:00Z" });
  await createReport({ title: "Already approved", status: "approved" });
  await createReport({ title: "Waiting evidence", status: "in_progress", evidence: "pending" });
  await FlagModel.create({ reportCode: pendingId, reason: "Wrong location" });
  admin = await apiAs(playwright, "admin@e2e.test");
});

const titles = async (query: string) => {
  const response = await admin.get(`/api/admin/reports${query}`);
  expect(response.status(), query).toBe(200);
  return (await response.json()).map((r: { title: string }) => r.title);
};

test("lists the review queue newest first with private details", async () => {
  expect(await titles("?status=pending,under_review")).toEqual(["New pending", "Being reviewed", "Old pending"]);
  const queue = await (await admin.get("/api/admin/reports?status=pending")).json();
  expect(queue[1]).toMatchObject({
    id: pendingId,
    status: "pending",
    reporter: { name: "Private Person" },
    imageUrl: `/api/reports/${pendingId}/photo`,
    openFlags: 1,
    history: [{ label: "Pending", tone: "neutral", note: "Submitted by Private Person" }],
  });
});

test("filters the queue by category", async () => {
  expect(await titles("?status=pending&category=water")).toEqual(["New pending"]);
  expect(await titles("")).toHaveLength(5);
  expect((await admin.get("/api/admin/reports?status=waiting_confirmation")).status()).toBe(400);
});

test("returns one report, its photo and the counts", async () => {
  const report = await admin.get(`/api/admin/reports/${pendingId}`);
  expect(report.status()).toBe(200);
  expect((await admin.get((await report.json()).imageUrl)).status()).toBe(200);
  expect((await admin.get("/api/admin/reports/BE-999999")).status()).toBe(404);

  expect(await (await admin.get("/api/admin/overview")).json()).toEqual({
    total: 5, pending: 2, underReview: 1, approved: 1, inProgress: 1, resolved: 0, rejected: 0,
    awaitingReview: 3, openFlags: 1, pendingEvidence: 1, openMessages: 0,
  });
});

test("is closed to everyone but admins", async ({ playwright, request }) => {
  const paths = ["/api/admin/reports", `/api/admin/reports/${pendingId}`, "/api/admin/overview"];
  for (const path of paths) expect((await request.get(path)).status(), path).toBe(401);
  for (const email of ["resident@e2e.test", "municipality@e2e.test"]) {
    const other = await apiAs(playwright, email);
    for (const path of paths) expect((await other.get(path)).status(), `${email} ${path}`).toBe(403);
  }
  const forged = await request.get("/api/admin/reports", { headers: { Cookie: "authjs.session-token=eyJhbGciOiJkaXIifQ..forged.token.x" } });
  expect(forged.status()).toBe(401);
});
