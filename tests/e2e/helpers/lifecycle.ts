/**
 * The BaladEye report lifecycle, one function per stage, driven only through the real screens.
 *
 *   resident submits -> pending -> admin approves -> admin assigns a municipality (in progress)
 *   -> municipality adds a progress note and submits repair evidence -> admin verifies the evidence
 *   -> resolved -> the resident sees it resolved
 *
 * Every stage takes an `Actor`. The functional tests pass `fastActor` (plain Playwright actions);
 * the demo recording passes a human-paced actor from tests/demo/helpers/cinematic.ts. The steps
 * and assertions are therefore the same in both, and nothing here talks to the database.
 */
import { expect, type Locator, type Page } from "@playwright/test";
import { jpeg } from "./files";

export interface Actor {
  click(target: Locator): Promise<void>;
  type(target: Locator, text: string): Promise<void>;
  /** Choose a file through the real "Upload" button (the browser's file chooser). */
  upload(page: Page, button: Locator, file: { name: string; mimeType: string; buffer: Buffer }): Promise<void>;
  /** Keep something on screen for `ms` (zero in the fast actor). */
  hold(ms?: number): Promise<void>;
  scrollTo(target: Locator): Promise<void>;
}

export const fastActor: Actor = {
  click: (target) => target.click(),
  type: (target, text) => target.fill(text),
  upload: async (page, button, file) => {
    const chooser = page.waitForEvent("filechooser");
    await button.click();
    await (await chooser).setFiles(file);
  },
  hold: async () => {},
  scrollTo: (target) => target.scrollIntoViewIfNeeded(),
};

export interface LifecycleInput {
  description: string;
  categoryLabel: RegExp;
  progressNote: string;
  evidenceComment: string;
  municipalityName: string;
  /** Searched on the live map to place the pin (ignored by the offline picker). */
  placeQuery: string;
  /** The photo of the finished repair. */
  repairPhoto: Buffer;
}

export const reportPhoto = () => ({ name: "pothole.jpg", mimeType: "image/jpeg", buffer: jpeg() });

/** Marks a point in the recording (a no-op in functional tests). */
export type Mark = (label: string) => void;
export const noMark: Mark = () => {};

/* ---------- Stage 1: resident ---------- */

/** Fills and submits the report form. Returns the public id (BE-1001) once it is saved. */
export async function residentSubmitsReport(page: Page, a: Actor, input: LifecycleInput, mark: Mark = noMark) {
  await page.goto("/dashboard", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: /Good (morning|afternoon|evening)/ })).toBeVisible();
  await a.hold(900);
  mark("resident-dashboard");
  await a.click(page.getByRole("link", { name: "Report an Issue" }).first());
  await expect(page).toHaveURL(/\/report\/new/);
  await expect(page.getByRole("heading", { name: "Report an infrastructure issue" })).toBeVisible();

  await a.click(page.getByRole("combobox", { name: /category/i }));
  await a.click(page.getByRole("option", { name: input.categoryLabel }));

  await a.upload(page, page.getByRole("button", { name: "Upload Photo" }), reportPhoto());
  await expect(page.getByRole("button", { name: "Replace Photo" })).toBeVisible();

  await a.type(page.getByLabel("Description"), input.description);

  await a.click(page.getByRole("button", { name: "Select Location" }));
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  const offline = dialog.getByRole("button", { name: /Map placeholder/ });
  const live = dialog.locator('[data-map-ready="true"]');
  await expect(offline.or(live)).toBeVisible({ timeout: 45_000 });
  if (await offline.count()) {
    await a.hold(700);
    await a.click(offline);
  } else {
    // Live map: use the form's own place search so the pin lands on a real Beirut street.
    await a.hold(1500);
    await a.type(dialog.getByRole("searchbox", { name: "Search for a place" }), input.placeQuery);
    await a.click(dialog.getByRole("button", { name: "Search for a place" }));
  }
  await expect(dialog.locator("p.font-mono")).toBeVisible({ timeout: 20_000 });
  await a.hold(2600); // let the map tiles settle on the chosen spot
  await a.click(dialog.getByRole("button", { name: "Confirm Location" }));
  await expect(dialog).toBeHidden();

  await a.scrollTo(page.getByRole("button", { name: "Submit Report" }));
  await a.hold(500);
  mark("form-complete");
  await a.click(page.getByRole("button", { name: "Submit Report" }));
  await page.waitForURL(/\/report\/BE-\d+\/submitted/, { timeout: 30_000 });
  const code = /BE-\d+/.exec(page.url())![0];
  await expect(page.getByRole("heading", { name: "Report submitted, thank you" })).toBeVisible();
  await expect(page.getByText(`#${code}`)).toBeVisible();
  await expect(page.getByText("Pending", { exact: true }).first()).toBeVisible();
  mark("submitted-pending");
  return code;
}

/** The report is in the resident's own list, still pending, and survives a reload. */
export async function residentSeesPending(page: Page, a: Actor, code: string, mark: Mark = noMark) {
  await page.goto("/my-reports", { waitUntil: "networkidle" });
  const card = page.locator(`a[href="/report/${code}"]`).first();
  await expect(card).toBeVisible();
  await page.reload({ waitUntil: "networkidle" });
  await expect(page.getByText(code).first()).toBeVisible();
  await expect(page.getByText("Pending", { exact: true }).first()).toBeVisible();
  mark("my-reports-pending");
  await a.hold(1200);
}

/* ---------- Stage 2: administrator ---------- */

/** Opens the report in the review queue, reads it and clicks Approve, then confirms. */
export async function adminApprovesReport(page: Page, a: Actor, code: string, mark: Mark = noMark) {
  await page.goto("/admin/reviews", { waitUntil: "networkidle" });
  const open = page.getByRole("link", { name: /Open details/ }).filter({ hasText: code }).or(page.locator(`a[href="/admin/reviews/${code}"]`)).first();
  await expect(open).toBeVisible();
  mark("admin-queue");
  await a.hold(900);
  await a.click(open);
  await expect(page).toHaveURL(new RegExp(`/admin/reviews/${code}$`));
  await expect(page.getByRole("heading", { name: "Decision" })).toBeVisible();
  await a.scrollTo(page.getByRole("heading", { name: "Description" }));
  await a.hold(1200);
  const approve = page.getByRole("button", { name: "Approve", exact: true });
  await expect(approve).toBeEnabled();
  mark("admin-reviewing");
  await a.scrollTo(approve);
  await a.click(approve);
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Approve this report?")).toBeVisible();
  await a.hold(800);
  mark("admin-approve-confirm");
  await a.click(dialog.getByRole("button", { name: "Approve report" }));
  await expect(page.getByText("Report approved and published on the public map.")).toBeVisible();
  mark("admin-approved");
  await a.hold(1800);
  await page.reload({ waitUntil: "networkidle" });
  await expect(page.getByText(/already approved/)).toBeVisible();
}

/** Approved reports are routed to a municipality from the assignments page. */
export async function adminAssignsMunicipality(page: Page, a: Actor, code: string, municipalityName: string, mark: Mark = noMark) {
  await page.goto("/admin/assignments", { waitUntil: "networkidle" });
  const row = page.locator("li, article, section, div").filter({ hasText: code }).filter({ has: page.getByRole("button", { name: "Assign", exact: true }) }).last();
  await expect(row).toBeVisible();
  mark("admin-assignments");
  await a.hold(800);
  const select = row.getByRole("combobox", { name: "Municipality" });
  await a.scrollTo(select);
  await a.click(select);
  await select.selectOption({ label: new RegExp(municipalityName, "i") as unknown as string }).catch(async () => {
    const label = (await select.locator("option").allTextContents()).find((text) => text.includes(municipalityName))!;
    await select.selectOption({ label });
  });
  await a.hold(600);
  await a.click(row.getByRole("button", { name: "Assign", exact: true }));
  await expect(page.getByText(/Assigned to .*In Progress/)).toBeVisible();
  mark("admin-assigned");
  await a.hold(1800);
}

/* ---------- Stage 3: municipality ---------- */

export async function municipalityWorksReport(page: Page, a: Actor, code: string, input: LifecycleInput, mark: Mark = noMark) {
  await page.goto("/municipality", { waitUntil: "networkidle" });
  const open = page.locator(`a[href="/municipality/reports/${code}"]`).first();
  await expect(open).toBeVisible();
  mark("muni-list");
  await a.hold(900);
  await a.click(open);
  await expect(page).toHaveURL(new RegExp(`/municipality/reports/${code}$`));
  await expect(page.getByText(code).first()).toBeVisible();
  await a.hold(1200);
  mark("muni-detail");

  await a.click(page.getByRole("button", { name: "Add progress update" }));
  const dialog = page.getByRole("dialog");
  await a.type(dialog.getByLabel("Progress note"), input.progressNote);
  await a.click(dialog.getByRole("button", { name: "Confirm", exact: true }));
  await expect(page.getByText(input.progressNote)).toBeVisible();
  mark("muni-progress");
  await a.hold(1000);

  await a.scrollTo(page.getByRole("heading", { name: "After-repair evidence" }));
  await a.upload(page, page.getByRole("button", { name: "Upload Photo" }), { name: "repaired-road.jpg", mimeType: "image/jpeg", buffer: input.repairPhoto });
  await expect(page.getByRole("button", { name: "Replace Photo" })).toBeVisible();
  await a.type(page.getByLabel("Repair comment (optional)"), input.evidenceComment);
  mark("muni-evidence-ready");
  await a.click(page.getByRole("button", { name: "Submit evidence", exact: true }));
  await expect(page.getByText("Waiting for admin confirmation")).toBeVisible();
  mark("muni-evidence-submitted");
  await a.hold(1800);
  await page.reload({ waitUntil: "networkidle" });
  await expect(page.getByText("Waiting for admin confirmation")).toBeVisible();
}

/* ---------- Stage 3b: administrator verifies the repair ---------- */

export async function adminVerifiesRepair(page: Page, a: Actor, code: string, mark: Mark = noMark) {
  await page.goto("/admin/evidence", { waitUntil: "networkidle" });
  const open = page.locator(`a[href="/admin/evidence/${code}"]`).first();
  await expect(open).toBeVisible();
  mark("admin-evidence-queue");
  await a.hold(700);
  await a.click(open);
  await expect(page).toHaveURL(new RegExp(`/admin/evidence/${code}$`));
  await a.hold(1500);
  const approve = page.getByRole("button", { name: "Approve Evidence" });
  mark("admin-evidence-review");
  await a.scrollTo(approve);
  await a.click(approve);
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Approve repair evidence?")).toBeVisible();
  await a.hold(700);
  await a.click(dialog.getByRole("button", { name: "Approve Evidence" }));
  await expect(page.getByText("Evidence approved. The report is now Resolved.")).toBeVisible();
  mark("admin-resolved");
  await a.hold(1800);
}

/* ---------- Stage 4: resident follow-up ---------- */

export async function residentSeesResolved(page: Page, a: Actor, code: string, mark: Mark = noMark) {
  await page.goto("/dashboard", { waitUntil: "networkidle" });
  await a.hold(500);
  await a.click(page.getByRole("link", { name: "My Reports" }).first());
  await expect(page).toHaveURL(/\/my-reports/);
  const link = page.locator(`a[href="/report/${code}"]`).first();
  await expect(link).toBeVisible();
  await a.hold(900);
  mark("resident-list-resolved");
  await a.click(link);
  await expect(page).toHaveURL(new RegExp(`/report/${code}$`));
  await expect(page.getByText("Resolved", { exact: true }).first()).toBeVisible();
  await a.hold(1500);
  mark("resident-resolved");
  await a.hold(2000);
  await page.reload({ waitUntil: "networkidle" });
  await expect(page.getByText("Resolved", { exact: true }).first()).toBeVisible();
}
