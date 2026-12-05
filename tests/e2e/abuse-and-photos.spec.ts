/** Item 8: rate limits and photos stored small without GPS. (Password login and its lock were removed: sign-in is Google only.) */
import { expect, test, type APIRequestContext } from "@playwright/test";
import sharp from "sharp";
import { RateLimitModel } from "@/server/models/rate-limit";
import { apiAs } from "./helpers/auth";
import { countPhotos, resetDb } from "./helpers/db";
import { createUser } from "./helpers/factories";
import { photoFile, reportForm } from "./helpers/files";

let resident: APIRequestContext;

test.beforeAll(async ({ playwright }) => {
  await resetDb();
  await createUser({ email: "reporter@e2e.test" });
  resident = await apiAs(playwright, "reporter@e2e.test");
});

test.beforeEach(async () => {
  await RateLimitModel.deleteMany({});
});

/** A 3000 x 2000 phone-style photo that carries GPS coordinates in its EXIF. */
const phonePhoto = () =>
  sharp({ create: { width: 3000, height: 2000, channels: 3, background: { r: 120, g: 90, b: 60 } } })
    .jpeg({ quality: 90 })
    .withExif({ IFD0: { Make: "PhoneMaker" }, IFD3: { GPSLatitudeRef: "N", GPSLatitude: "33/1 53/1 37/1" } })
    .toBuffer();

test("photos are stored at most 1600 px, as JPEG, without EXIF or GPS", async () => {
  const original = await phonePhoto();
  expect((await sharp(original).metadata()).exif).toBeDefined();

  const created = await resident.post("/api/reports", {
    multipart: reportForm({ photo: photoFile(original, "image/jpeg", "IMG_1234.jpg") }),
  });
  expect(created.status()).toBe(201);
  const photo = await resident.get((await created.json()).photoUrl);
  const stored = await sharp(await photo.body()).metadata();
  expect(stored).toMatchObject({ format: "jpeg", width: 1600, height: 1067 });
  expect(stored.exif).toBeUndefined();
  expect((await photo.body()).toString("latin1")).not.toContain("PhoneMaker");
});

test("a file that only looks like a JPEG is refused and nothing is stored", async () => {
  const before = await countPhotos();
  const fake = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(2000, 7)]);
  const response = await resident.post("/api/reports", { multipart: reportForm({ photo: photoFile(fake, "image/jpeg", "x.jpg") }) });
  expect(response.status()).toBe(415);
  expect(await countPhotos()).toBe(before);
});

test("a resident can send 10 reports a day", async () => {
  for (let i = 0; i < 10; i++) expect((await resident.post("/api/reports", { multipart: reportForm() })).status()).toBe(201);
  const refused = await resident.post("/api/reports", { multipart: reportForm() });
  expect(refused.status()).toBe(429);
  expect((await refused.json()).message).toContain("10 reports a day");
  // Invalid submissions don't use the allowance (they are refused for their own reason).
  expect((await resident.post("/api/reports", { multipart: reportForm({ address: "" }) })).status()).toBe(400);
});
