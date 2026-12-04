import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import sharp from "sharp";
import { compressPhoto } from "../../src/server/storage/compress";

// Real native image decoding/encoding. No database, server or external service.
const inputPhoto = readFileSync(path.join(process.cwd(), "public/images/reports/pothole.jpg"));
const create = (width: number, height: number, channels: 3 | 4 = 3) => sharp({
  create: { width, height, channels, background: { r: 120, g: 60, b: 30, alpha: channels === 4 ? 0.4 : 1 } },
});

test("compression reduces the real project JPEG and keeps it decodable", async () => {
  const result = await compressPhoto(inputPhoto, "image/jpeg");
  assert.equal(result.type, "image/jpeg"); assert.ok(result.data.length < inputPhoto.length);
  const metadata = await sharp(result.data).metadata();
  assert.equal(metadata.format, "jpeg"); assert.equal(metadata.width, 1100); assert.equal(metadata.height, 684);
});
test("large landscape photos keep their full aspect ratio without cropping", async () => {
  const input = await create(3200, 2400).jpeg({ quality: 100 }).toBuffer();
  const result = await compressPhoto(input, "image/jpeg"); const metadata = await sharp(result.data).metadata();
  assert.ok(result.data.length < input.length); assert.equal(metadata.width, 1600); assert.equal(metadata.height, 1200);
});
test("large portrait photos keep their aspect ratio", async () => {
  const input = await create(2400, 3200).jpeg({ quality: 100 }).toBuffer();
  const result = await compressPhoto(input, "image/jpeg"); const metadata = await sharp(result.data).metadata();
  assert.equal(metadata.width, 1200); assert.equal(metadata.height, 1600);
});
test("small photos are not enlarged in pixel dimensions", async () => {
  const input = await create(320, 200).jpeg({ quality: 100 }).toBuffer();
  const result = await compressPhoto(input, "image/jpeg"); const metadata = await sharp(result.data).metadata();
  assert.equal(metadata.width, 320); assert.equal(metadata.height, 200);
});
test("opaque PNG photos can be stored as a smaller JPEG with the correct MIME", async () => {
  const input = await sharp(inputPhoto).png({ compressionLevel: 0 }).toBuffer();
  const result = await compressPhoto(input, "image/png");
  assert.equal(result.type, "image/jpeg"); assert.ok(result.data.length < input.length);
  assert.equal((await sharp(result.data).metadata()).format, "jpeg");
});
test("transparent PNGs retain their alpha channel", async () => {
  const input = await create(2400, 1800, 4).png({ compressionLevel: 0 }).toBuffer();
  const result = await compressPhoto(input, "image/png");
  assert.equal(result.type, "image/png"); assert.ok(result.data.length < input.length);
  const { data, info } = await sharp(result.data).raw().toBuffer({ resolveWithObject: true });
  assert.equal(info.width, 1600); assert.equal(info.height, 1200); assert.equal(info.channels, 4);
  assert.ok(data[3] > 0 && data[3] < 255);
});
test("an already efficient tiny PNG never gets a larger stored file", async () => {
  const input = await create(1, 1).png({ compressionLevel: 9 }).toBuffer();
  const result = await compressPhoto(input, "image/png");
  assert.ok(result.data.length <= input.length);
  if (result.type === "image/png") assert.deepEqual(result.data, input);
});
test("EXIF rotation is applied before metadata is removed from re-encoded photos", async () => {
  const input = await create(3200, 2400).jpeg({ quality: 100 }).withMetadata({ orientation: 6 }).toBuffer();
  const result = await compressPhoto(input, "image/jpeg"); const metadata = await sharp(result.data).metadata();
  assert.equal(metadata.width, 1200); assert.equal(metadata.height, 1600);
  assert.equal(metadata.orientation, undefined); assert.equal(metadata.exif, undefined);
});
for (const [name, input, type] of [
  ["empty data", Buffer.alloc(0), "image/jpeg"],
  ["forged JPEG signature", Buffer.from([0xff, 0xd8, 0xff, 0, 0]), "image/jpeg"],
  ["forged PNG signature", Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), "image/png"],
  ["truncated JPEG", inputPhoto.subarray(0, Math.floor(inputPhoto.length / 2)), "image/jpeg"],
  ["a JPEG claimed to be PNG", inputPhoto, "image/png"],
] as const) {
  test(`compression rejects ${name} with a safe error`, async () => {
    await assert.rejects(compressPhoto(input, type), (error: unknown) => {
      assert.equal((error as { status: number }).status, 415);
      assert.equal((error as Error).message, "We couldn't read this photo. Try another JPG or PNG.");
      return true;
    });
  });
}
test("valid JPEG bytes declared as an unsupported MIME are rejected", async () => {
  await assert.rejects(compressPhoto(inputPhoto, "image/gif" as "image/jpeg"), { status: 415 });
});
test("non-photo SVG input cannot use the image library's other format support", async () => {
  const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10"/></svg>');
  await assert.rejects(compressPhoto(svg, "image/png"), { status: 415 });
});
test("an image above the decoded pixel limit is rejected", async () => {
  const input = await create(8100, 8000).png().toBuffer();
  await assert.rejects(compressPhoto(input, "image/png"), { status: 415 });
});
test("repeated and concurrent compression calls keep their input/output separate", async () => {
  const original = Buffer.from(inputPhoto);
  const [first, second] = await Promise.all([compressPhoto(inputPhoto, "image/jpeg"), compressPhoto(inputPhoto, "image/jpeg")]);
  assert.deepEqual(inputPhoto, original); assert.deepEqual(first.data, second.data);
  assert.ok(first.data.length <= inputPhoto.length);
});
