/** Prepared for later isolated database/HTTP verification after compression is activated. */
import { expect, test, type APIRequestContext, type PlaywrightWorkerArgs } from "@playwright/test";
import mongoose from "mongoose";
import sharp from "sharp";
import { ReportModel } from "@/server/models/report";
import { apiAs } from "./helpers/auth";
import { countPhotos, resetDb } from "./helpers/db";
import { createReport, createUser } from "./helpers/factories";
import { jpeg, photoFile, reportForm } from "./helpers/files";

const clients: APIRequestContext[] = [];
async function client(playwright: PlaywrightWorkerArgs["playwright"], email: string) {
  const api = await apiAs(playwright, email); clients.push(api); return api;
}
test.beforeEach(async () => {
  await resetDb();
  await createUser({ email: "resident@compression.test" });
  await createUser({ email: "staff@compression.test", role: "municipality", municipalityId: "m-beirut" });
});
test.afterEach(async () => { await Promise.all(clients.splice(0).map(api => api.dispose())); });

test("resident photos are re-encoded and served without metadata", async ({ playwright }) => {
  const api = await client(playwright, "resident@compression.test"); const input = jpeg();
  const response = await api.post("/api/reports", { multipart: reportForm({ photo: photoFile(input, "image/jpeg") }) });
  expect(response.status()).toBe(201); const report = await response.json();
  const photo = await api.get(report.photoUrl); expect(photo.status()).toBe(200);
  const stored = await photo.body(); expect(stored.length).toBeGreaterThan(0);
  const metadata = await sharp(stored).metadata(); expect(metadata.format).toBe("jpeg"); expect(metadata.exif).toBeUndefined();
  expect(photo.headers()["content-type"]).toBe("image/jpeg");
  if (photo.headers()["content-length"]) expect(photo.headers()["content-length"]).toBe(String(stored.length));
  const document = await ReportModel.findOne({ code: report.id }).orFail().lean();
  const file = await mongoose.connection.db!.collection("photos.files").findOne({ _id: new mongoose.mongo.ObjectId(document.photoFileId) });
  expect(file?.length).toBe(stored.length);
});

test("municipality after-repair photos use the same compression path", async ({ playwright }) => {
  const api = await client(playwright, "staff@compression.test");
  const report = await createReport({ status: "in_progress" });
  const input = await sharp(jpeg()).resize({ width: 3200 }).jpeg({ quality: 95 }).toBuffer();
  expect(input.length).toBeLessThanOrEqual(4 * 1024 * 1024);
  const response = await api.post(`/api/reports/${report.code}/repair-evidence`, {
    multipart: { photo: photoFile(input, "image/jpeg"), comment: "Repair completed" },
  });
  expect(response.status()).toBe(200); const result = await response.json();
  expect(result.status).toBe("waiting_confirmation");
  const photo = await api.get(result.repairEvidence.photoUrl); expect(photo.status()).toBe(200);
  const stored = await photo.body(); expect(stored.length).toBeLessThan(input.length);
  const metadata = await sharp(stored).metadata();
  expect(metadata.width).toBeLessThanOrEqual(1600); expect(metadata.height).toBeLessThanOrEqual(1600);
  expect(photo.headers()["cache-control"]).toBe("private, no-store");
});

test("unreadable image pixels are rejected without saving a report or photo", async ({ playwright }) => {
  const api = await client(playwright, "resident@compression.test");
  const response = await api.post("/api/reports", { multipart: reportForm({
    photo: photoFile(Buffer.from([0xff, 0xd8, 0xff, 0, 0]), "image/jpeg"),
  }) });
  expect(response.status()).toBe(415);
  expect(await ReportModel.countDocuments()).toBe(0); expect(await countPhotos()).toBe(0);
  expect(await mongoose.connection.db!.collection("photos.chunks").countDocuments()).toBe(0);
});
