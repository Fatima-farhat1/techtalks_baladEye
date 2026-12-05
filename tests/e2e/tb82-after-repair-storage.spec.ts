/** TB-82 integration checks, prepared for the later isolated/online test DB phase. */
import { expect, test, type APIRequestContext, type PlaywrightWorkerArgs } from "@playwright/test";
import mongoose from "mongoose";
import { ReportModel } from "@/server/models/report";
import { savePhoto } from "@/server/storage/photos";
import { compressPhoto } from "@/server/storage/compress";
import { apiAs } from "./helpers/auth";
import { countPhotos, resetDb } from "./helpers/db";
import { createReport, createUser } from "./helpers/factories";
import { jpeg, photoFile, PNG } from "./helpers/files";

let code: string;
const clients: APIRequestContext[] = [];
async function client(playwright: PlaywrightWorkerArgs["playwright"], email = "staff@tb82.test") {
  const api = await apiAs(playwright, email); clients.push(api); return api;
}
test.beforeEach(async () => {
  await resetDb();
  await createUser({ email: "staff@tb82.test", role: "municipality", municipalityId: "m-beirut" });
  await createUser({ email: "foreign@tb82.test", role: "municipality", municipalityId: "m-tripoli" });
  await createUser({ email: "admin@tb82.test", role: "admin" });
  const reporter = await createUser({ email: "reporter@tb82.test" });
  code = (await createReport({ status: "in_progress", reporter: { id: reporter.id, name: reporter.name } })).code;
});
test.afterEach(async () => { await Promise.all(clients.splice(0).map(api => api.dispose())); });

for (const [mime, extension] of [["image/png", "png"], ["image/jpeg", "jpg"]] as const) {
  test(`TB-82 compresses ${extension} and serves the stored bytes with private headers`, async ({ playwright }) => {
    const staff = await client(playwright); const bytes = mime === "image/png" ? PNG : jpeg();
    const expected = await compressPhoto(bytes, mime);
    const response = await staff.post(`/api/reports/${code}/repair-evidence`, {
      multipart: { photo: photoFile(bytes, mime, "../../untrusted.html") },
    });
    expect(response.status()).toBe(200);
    const photo = await staff.get((await response.json()).repairEvidence.photoUrl);
    expect(photo.status()).toBe(200); expect(await photo.body()).toEqual(expected.data);
    expect(expected.data.length).toBeGreaterThan(0);
    expect(photo.headers()["content-type"]).toBe(expected.type);
    if (photo.headers()["content-length"]) expect(photo.headers()["content-length"]).toBe(String(expected.data.length));
    expect(photo.headers()["x-content-type-options"]).toBe("nosniff");
    expect(photo.headers()["cache-control"]).toBe("private, no-store");
    const stored = await ReportModel.findOne({ code }).orFail().lean();
    const id = new mongoose.mongo.ObjectId(stored.evidence!.photoFileId);
    const file = await mongoose.connection.db!.collection("photos.files").findOne({ _id: id });
    expect(file?.filename).toBe(`photo.${expected.type === "image/png" ? "png" : "jpg"}`);
    expect(file?.metadata?.contentType).toBe(expected.type); expect(file?.length).toBe(expected.data.length);
    expect(await mongoose.connection.db!.collection("photos.chunks").countDocuments({ files_id: id })).toBeGreaterThan(0);
  });
}

test("TB-82 invalid uploads create neither metadata nor chunks", async ({ playwright }) => {
  const staff = await client(playwright);
  for (const [photo, status] of [
    [photoFile(PNG, "image/jpeg", "fake.jpg"), 415],
    [photoFile(Buffer.from("GIF89a"), "image/gif", "a.gif"), 415],
    [photoFile(Buffer.alloc(0)), 400],
    [photoFile(Buffer.alloc(4 * 1024 * 1024 + 1)), 413],
  ] as const) {
    expect((await staff.post(`/api/reports/${code}/repair-evidence`, { multipart: { photo } })).status()).toBe(status);
  }
  expect(await countPhotos()).toBe(0);
  expect(await mongoose.connection.db!.collection("photos.chunks").countDocuments()).toBe(0);
});

test("TB-82 pending photos reject public and foreign access, then become public after approval", async ({ playwright, request }) => {
  const staff = await client(playwright);
  const response = await staff.post(`/api/reports/${code}/repair-evidence`, { multipart: { photo: photoFile() } });
  expect(response.status()).toBe(200); const url = (await response.json()).repairEvidence.photoUrl;
  const foreign = await client(playwright, "foreign@tb82.test");
  expect((await request.get(url)).status()).toBe(404); expect((await foreign.get(url)).status()).toBe(404);
  const admin = await client(playwright, "admin@tb82.test");
  expect((await admin.post(`/api/admin/evidence/${code}/approve`)).status()).toBe(200);
  const publicPhoto = await request.get(url);
  expect(publicPhoto.status()).toBe(200); expect(await publicPhoto.body()).toEqual((await compressPhoto(PNG, "image/png")).data);
  expect(publicPhoto.headers()["cache-control"]).toBe("public, max-age=60");
  await ReportModel.updateOne({ code }, { $set: { status: "under_review" } });
  expect((await request.get(url)).status()).toBe(404);
});

test("TB-82 competing submissions leave chunks only for the accepted photo", async ({ playwright }) => {
  const staff = await client(playwright);
  const responses = await Promise.all([0, 1].map(() => staff.post(`/api/reports/${code}/repair-evidence`, { multipart: { photo: photoFile() } })));
  expect(responses.map(response => response.status()).sort()).toEqual([200, 409]);
  expect(await countPhotos()).toBe(1);
  const stored = await ReportModel.findOne({ code }).orFail().lean();
  const chunks = await mongoose.connection.db!.collection("photos.chunks").find({}).toArray();
  expect(chunks.length).toBeGreaterThan(0);
  expect(chunks.every(chunk => String(chunk.files_id) === stored.evidence!.photoFileId)).toBe(true);
});

test("TB-82 failed chunk upload cleans partial real GridFS data (requires approved cleanup fix)", async () => {
  const prototype = mongoose.mongo.GridFSBucket.prototype;
  const original = prototype.openUploadStream;
  try {
    prototype.openUploadStream = function (this: InstanceType<typeof mongoose.mongo.GridFSBucket>, ...args: Parameters<typeof original>) {
      const upload = original.apply(this, args);
      const write = upload._write.bind(upload);
      upload._write = (chunk, encoding, callback) => write(chunk, encoding, error => callback(error ?? new Error("Injected chunk upload failure")));
      return upload;
    };
    const data = Buffer.alloc(512 * 1024); PNG.copy(data);
    await expect(savePhoto(data, "image/png")).rejects.toThrow("Injected chunk upload failure");
  } finally {
    prototype.openUploadStream = original;
  }
  expect(await countPhotos()).toBe(0);
  expect(await mongoose.connection.db!.collection("photos.chunks").countDocuments()).toBe(0);
});
