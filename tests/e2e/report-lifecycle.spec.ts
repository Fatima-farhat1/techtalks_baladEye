/**
 * The whole report lifecycle as ONE ordered test, so a later stage can never run (or pass) when an
 * earlier mandatory stage failed:
 *
 *   resident submits -> pending -> admin approves -> admin assigns -> municipality works the report
 *   -> admin verifies the repair -> resolved -> resident sees it resolved
 *
 * The municipality client must be the real one (E2E_MUNICIPALITY_REAL=1), like municipality-real.spec.ts.
 * The same report id is checked at every stage, and each gate is also checked over the API.
 */
import { expect, test } from "@playwright/test";
import { E2E } from "./env";
import { googleSignIn } from "./helpers/auth";
import { resetDb } from "./helpers/db";
import { createUser } from "./helpers/factories";
import { syntheticRepairPhoto } from "./helpers/files";
import {
  adminApprovesReport, adminAssignsMunicipality, adminVerifiesRepair, fastActor, municipalityWorksReport,
  residentSeesPending, residentSeesResolved, residentSubmitsReport, type LifecycleInput,
} from "./helpers/lifecycle";
import { DEMO_ACCOUNTS } from "../demo/fixtures/demo-report";

test.skip(process.env.E2E_MUNICIPALITY_REAL !== "1", "Requires the real municipality client build (E2E_MUNICIPALITY_REAL=1).");

const status = async (api: import("@playwright/test").APIRequestContext, code: string) =>
  (await api.get(`/api/reports/${code}`)).status();

test("report lifecycle: resident -> admin approval -> municipality -> verified resolution -> resident", async ({ browser }) => {
  test.setTimeout(240_000);
  await resetDb();
  for (const account of Object.values(DEMO_ACCOUNTS)) await createUser(account);

  const input: LifecycleInput = {
    description: "A large pothole has developed on this road, creating difficulties for drivers and increasing the risk of vehicle damage. Municipal maintenance is requested.",
    categoryLabel: /Potholes/i,
    progressNote: "Crew scheduled and on site. Asphalt patching has started.",
    evidenceComment: "The reported road damage has been repaired by the municipal maintenance team. The affected area is now accessible to vehicles.",
    municipalityName: "Beirut",
    placeQuery: "Hamra, Beirut",
    repairPhoto: await syntheticRepairPhoto(),
  };

  // Three isolated, signed-in browser contexts: no cookie is ever shared between roles.
  const contexts = await Promise.all(
    (["resident", "admin", "municipality"] as const).map(async (role) => {
      const context = await browser.newContext({ baseURL: E2E.baseURL });
      await googleSignIn(context.request, DEMO_ACCOUNTS[role].email);
      return context;
    }),
  );
  const [resident, admin, municipality] = contexts;
  const [residentPage, adminPage, municipalityPage] = await Promise.all(contexts.map((context) => context.newPage()));
  let code = "";

  try {
    await test.step("1. Resident submits the report", async () => {
      code = await residentSubmitsReport(residentPage, fastActor, input);
      expect(code).toMatch(/^BE-\d+$/);
    });

    await test.step("2. Pending: persisted, listed for the resident, closed to the municipality", async () => {
      await residentSeesPending(residentPage, fastActor, code);
      const stored = await (await resident.request.get(`/api/reports/${code}`)).json();
      expect(stored).toMatchObject({ id: code, status: "pending" });
      // Gate 1 -> 2: the municipality can neither read nor list it, and cannot add progress.
      expect(await status(municipality.request, code)).toBe(404);
      expect(await (await municipality.request.get("/api/municipality/reports")).json()).toEqual([]);
      expect([403, 404]).toContain((await municipality.request.patch(`/api/reports/${code}/status`, { data: { status: "in_progress", note: "Too early" } })).status());
      // A resident cannot approve their own report.
      expect((await resident.request.post(`/api/admin/reports/${code}/approve`)).status()).toBe(403);
    });

    await test.step("3. Administrator explicitly approves that report", async () => {
      await adminApprovesReport(adminPage, fastActor, code);
      const approved = await (await admin.request.get(`/api/reports/${code}`)).json();
      expect(approved).toMatchObject({ id: code, status: "approved" });
      // Approved is public, but not yet the municipality's to manage.
      expect(await (await municipality.request.get("/api/municipality/reports")).json()).toEqual([]);
    });

    await test.step("4. Administrator routes it: municipality eligibility", async () => {
      await adminAssignsMunicipality(adminPage, fastActor, code, input.municipalityName);
      const listed = (await (await municipality.request.get("/api/municipality/reports")).json()) as { id: string; status: string }[];
      expect(listed.map((r) => r.id)).toEqual([code]);
      expect(listed[0].status).toBe("in_progress");
    });

    await test.step("5. Municipality works the same report and submits repair evidence", async () => {
      await municipalityWorksReport(municipalityPage, fastActor, code, input);
      // The municipality cannot resolve it itself: the repair needs the administrator's verification.
      const row = (await (await municipality.request.get("/api/municipality/reports")).json()) as { id: string; status: string }[];
      expect(row.find((r) => r.id === code)?.status).not.toBe("resolved");
    });

    await test.step("6. Administrator verifies the repair: resolved", async () => {
      await adminVerifiesRepair(adminPage, fastActor, code);
      expect(await (await admin.request.get(`/api/reports/${code}`)).json()).toMatchObject({ id: code, status: "resolved" });
    });

    await test.step("7. The original resident sees the same report resolved", async () => {
      await residentSeesResolved(residentPage, fastActor, code);
      expect(await (await resident.request.get(`/api/reports/${code}`)).json()).toMatchObject({ id: code, status: "resolved" });
    });
  } finally {
    await Promise.all(contexts.map((context) => context.close()));
  }
});
