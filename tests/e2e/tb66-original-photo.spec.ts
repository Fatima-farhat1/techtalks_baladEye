/** Prepared for isolated database/HTTP testing; never run by the offline runner. */
import { expect, test, type APIRequestContext, type PlaywrightWorkerArgs } from "@playwright/test";
import mongoose from "mongoose";
import sharp from "sharp";
import { ReportModel } from "@/server/models/report";
import { compressPhoto } from "@/server/storage/compress";
import { apiAs } from "./helpers/auth";
import { countPhotos, resetDb } from "./helpers/db";
import { createUser } from "./helpers/factories";
import { jpeg, photoFile, PNG, reportForm } from "./helpers/files";

const clients: APIRequestContext[] = [];
async function client(playwright: PlaywrightWorkerArgs["playwright"], email = "resident@tb66.test") {
  const api = await apiAs(playwright, email); clients.push(api); return api;
}
test.beforeEach(async () => {
  await resetDb();
  await createUser({ email: "resident@tb66.test" });
  await createUser({ email: "other@tb66.test" });
  await createUser({ email: "admin@tb66.test", role: "admin" });
  await createUser({ email: "staff@tb66.test", role: "municipality", municipalityId: "m-beirut" });
});
test.afterEach(async () => { await Promise.all(clients.splice(0).map(api => api.dispose())); });

for (const [mime, extension] of [["image/png", "png"], ["image/jpeg", "jpg"]] as const) {
  test(`TB-66 ${extension} is compressed, linked to its report and streams exact stored bytes`, async ({ playwright }) => {
    const api = await client(playwright); const bytes = mime === "image/png" ? PNG : jpeg();
    const expected = await compressPhoto(bytes, mime);
    const response = await api.post("/api/reports", { multipart: reportForm({
      photo: photoFile(bytes, mime, "../../forged.html"),
    }) });
    expect(response.status()).toBe(201); const body = await response.json();
    const report = await ReportModel.findOne({ code: body.id }).orFail().lean();
    const id = new mongoose.mongo.ObjectId(report.photoFileId);
    const file = await mongoose.connection.db!.collection("photos.files").findOne({ _id: id });
    expect(file).toMatchObject({ filename: `photo.${expected.type === "image/png" ? "png" : "jpg"}`,
      length: expected.data.length, metadata: { contentType: expected.type } });
    expect(await mongoose.connection.db!.collection("photos.chunks").countDocuments({ files_id: id })).toBeGreaterThan(0);
    const photo = await api.get(body.photoUrl);
    expect(photo.status()).toBe(200); expect(await photo.body()).toEqual(expected.data);
    expect((await sharp(expected.data).metadata()).exif).toBeUndefined();
    expect(photo.headers()["content-type"]).toBe(expected.type);
    if (photo.headers()["content-length"]) expect(photo.headers()["content-length"]).toBe(String(expected.data.length));
    expect(photo.headers()["x-content-type-options"]).toBe("nosniff");
    expect(photo.headers()["cache-control"]).toBe("private, no-store");
    expect(body).not.toHaveProperty("photoFileId");
  });
}

test("TB-66 invalid original photos leave no report, metadata or chunks", async ({ playwright }) => {
  const api = await client(playwright);
  for (const [photo, status] of [
    [undefined, 400], ["stored-id", 400], [photoFile(Buffer.alloc(0)), 400],
    [photoFile(PNG, "image/jpeg", "false.jpg"), 415],
    [photoFile(Buffer.from("GIF89a"), "image/gif", "a.gif"), 415],
    [photoFile(Buffer.from("not an image")), 415],
    [photoFile(Buffer.alloc(4 * 1024 * 1024 + 1)), 413],
  ] as const) {
    expect((await api.post("/api/reports", { multipart: reportForm({ photo }) })).status()).toBe(status);
  }
  expect(await ReportModel.countDocuments()).toBe(0); expect(await countPhotos()).toBe(0);
  expect(await mongoose.connection.db!.collection("photos.chunks").countDocuments()).toBe(0);
});

test("TB-66 original-photo privacy follows publication and withdrawal", async ({ playwright, request }) => {
  const api = await client(playwright);
  const response = await api.post("/api/reports", { multipart: reportForm() });
  expect(response.status()).toBe(201); const body = await response.json();
  expect((await request.get(body.photoUrl)).status()).toBe(404);
  for (const email of ["other@tb66.test", "staff@tb66.test"]) {
    expect((await (await client(playwright, email)).get(body.photoUrl)).status()).toBe(404);
  }
  const admin = await client(playwright, "admin@tb66.test");
  expect((await admin.get(body.photoUrl)).status()).toBe(200);
  expect((await admin.post(`/api/admin/reports/${body.id}/approve`)).status()).toBe(200);
  const publicPhoto = await request.get(body.photoUrl);
  expect(publicPhoto.status()).toBe(200); expect(await publicPhoto.body()).toEqual((await compressPhoto(PNG, "image/png")).data);
  expect(publicPhoto.headers()["cache-control"]).toBe("public, max-age=60");
  await ReportModel.updateOne({ code: body.id }, { $set: { status: "under_review" } });
  expect((await request.get(body.photoUrl)).status()).toBe(404);
  expect((await api.get(body.photoUrl)).status()).toBe(200);
  // Fresh requests are checked; previously downloaded/cached bytes are not revoked.
});

test("TB-66 equal filenames and forged stored IDs cannot cross-link photos", async ({ playwright }) => {
  const api = await client(playwright);
  const first = await api.post("/api/reports", { multipart: reportForm() });
  expect(first.status()).toBe(201); const firstBody = await first.json();
  const firstReport = await ReportModel.findOne({ code: firstBody.id }).orFail().lean();
  const bytes = jpeg();
  const second = await api.post("/api/reports", { multipart: reportForm({
    photo: photoFile(bytes, "image/jpeg", "photo.png"), photoFileId: firstReport.photoFileId,
  }) });
  expect(second.status()).toBe(201); const secondBody = await second.json();
  const secondReport = await ReportModel.findOne({ code: secondBody.id }).orFail().lean();
  expect(secondReport.photoFileId).not.toBe(firstReport.photoFileId);
  expect(await countPhotos()).toBe(2);
  expect(await (await api.get(firstBody.photoUrl)).body()).toEqual((await compressPhoto(PNG, "image/png")).data);
  expect(await (await api.get(secondBody.photoUrl)).body()).toEqual((await compressPhoto(bytes, "image/jpeg")).data);
});

test("TB-66 the exact four MB photo boundary survives an HTTP round trip", async ({ playwright }) => {
  const api = await client(playwright); const bytes = Buffer.alloc(4 * 1024 * 1024); PNG.copy(bytes);
  const response = await api.post("/api/reports", { multipart: reportForm({ photo: photoFile(bytes) }) });
  expect(response.status()).toBe(201); const body = await response.json();
  const photo = await api.get(body.photoUrl);
  expect(photo.status()).toBe(200); expect(await photo.body()).toEqual((await compressPhoto(bytes, "image/png")).data);
  expect(await countPhotos()).toBe(1);
});
