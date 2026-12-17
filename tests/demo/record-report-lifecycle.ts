/**
 * Records the four demo scenes against the running isolated server (npm run demo:server).
 * Each scene is its own signed-in browser context with Playwright video on, so a scene's video
 * holds only that role's real session. Marks (seconds into each video) and the report's stored
 * timestamps are written to demo-artifacts/raw/session.json for post-production and the
 * workflow-verification report.
 */
import { mkdirSync, rmSync, writeFileSync, renameSync, readdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";
import { connectTestDb } from "../e2e/helpers/db";
import { syntheticRepairPhoto } from "../e2e/helpers/files";
import {
  adminApprovesReport, adminAssignsMunicipality, adminVerifiesRepair, municipalityWorksReport,
  residentSeesPending, residentSeesResolved, residentSubmitsReport, type LifecycleInput,
} from "../e2e/helpers/lifecycle";
import { ReportModel } from "@/server/models/report";
import { addCursor, humanActor } from "./helpers/cinematic";
import { contextFor, saveSessions, seedDemoAccounts } from "./helpers/sessions";
import { DEMO_REPORT } from "./fixtures/demo-report";

const RAW = path.join(process.cwd(), "demo-artifacts", "raw");
const VIEWPORT = { width: 1920, height: 1080 };

async function main() {
  rmSync(RAW, { recursive: true, force: true });
  mkdirSync(RAW, { recursive: true });
  await connectTestDb();
  await seedDemoAccounts();
  await saveSessions();

  const input: LifecycleInput = {
    description: DEMO_REPORT.description,
    categoryLabel: DEMO_REPORT.categoryLabel,
    progressNote: DEMO_REPORT.progressNote,
    evidenceComment: DEMO_REPORT.evidenceComment,
    municipalityName: DEMO_REPORT.municipalityName,
    placeQuery: DEMO_REPORT.placeQuery,
    repairPhoto: await syntheticRepairPhoto(),
  };

  const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || "chrome", args: ["--hide-scrollbars"] });
  const session: Record<string, unknown> = { scenes: {} };
  let code = "";

  /** Runs one scene in its own context and keeps its video as raw/<name>.webm. */
  async function scene(name: string, role: "resident" | "admin" | "municipality", run: (page: import("@playwright/test").Page, mark: (l: string) => void) => Promise<void>) {
    const dir = path.join(RAW, name);
    const context = await contextFor(browser, role, { viewport: VIEWPORT, recordVideo: { dir, size: VIEWPORT } });
    await addCursor(context);
    const page = await context.newPage();
    const t0 = Date.now();
    const marks: Record<string, number> = {};
    const mark = (label: string) => { marks[label] = +((Date.now() - t0) / 1000).toFixed(2); };
    try {
      await run(page, mark);
      mark("end");
    } finally {
      await context.close();
    }
    const file = readdirSync(dir).find((f) => f.endsWith(".webm"))!;
    renameSync(path.join(dir, file), path.join(RAW, `${name}.webm`));
    rmSync(dir, { recursive: true, force: true });
    (session.scenes as Record<string, unknown>)[name] = { role, marks };
    console.log(`scene ${name} recorded`, marks);
  }

  await scene("01-resident-submission", "resident", async (page, mark) => {
    const a = humanActor(page);
    code = await residentSubmitsReport(page, a, input, mark);
    await a.hold(1800);
    await residentSeesPending(page, a, code, mark);
  });

  await scene("02-admin-approval", "admin", async (page, mark) => {
    const a = humanActor(page);
    await adminApprovesReport(page, a, code, mark);
    await adminAssignsMunicipality(page, a, code, input.municipalityName, mark);
  });

  await scene("03a-municipality-work", "municipality", async (page, mark) => {
    await municipalityWorksReport(page, humanActor(page), code, input, mark);
  });

  await scene("03b-admin-verifies", "admin", async (page, mark) => {
    await adminVerifiesRepair(page, humanActor(page), code, mark);
  });

  await scene("04-resident-followup", "resident", async (page, mark) => {
    await residentSeesResolved(page, humanActor(page), code, mark);
  });

  await browser.close();

  const stored = await ReportModel.findOne({ code }).lean();
  session.code = code;
  session.report = {
    code, status: stored?.status, submittedAt: stored?.submittedAt,
    municipalityId: stored?.assignment?.municipalityId,
    history: stored?.history.map((h) => ({ event: h.event, status: h.status, at: h.at, by: h.by?.role })),
  };
  writeFileSync(path.join(RAW, "session.json"), JSON.stringify(session, null, 2));
  console.log("report", code, "final status", stored?.status);
  process.exit(0);
}

main().catch((error) => { console.error(error); process.exit(1); });
