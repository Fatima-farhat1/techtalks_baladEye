/** Item 8: rate limits, a login lock strangers can't abuse, and photos stored small without GPS. */
import { expect, test, type APIRequestContext } from "@playwright/test";
import sharp from "sharp";
import { RateLimitModel } from "@/server/models/rate-limit";
import { E2E } from "./env";
import { apiAs } from "./helpers/auth";
import { countPhotos, resetDb } from "./helpers/db";
import { createUser, PASSWORD } from "./helpers/factories";
import { photoFile, reportForm } from "./helpers/files";

let resident: APIRequestContext;

test.beforeAll(async ({ playwright }) => {
  await resetDb();
  await createUser({ email: "reporter@e2e.test" });
  await createUser({ email: "target@e2e.test" });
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

test("one network can create 5 accounts an hour", async ({ request }) => {
  const signUp = (n: number, ip: string) =>
    request.post("/api/auth/register", {
      data: { fullName: "New Person", email: `new${n}-${ip}@e2e.test`, password: "Passw0rd!x" },
      headers: { "x-forwarded-for": ip },
    });
  for (let i = 0; i < 5; i++) expect((await signUp(i, "10.7.0.1")).status()).toBe(201);
  expect((await signUp(5, "10.7.0.1")).status()).toBe(429);
  expect((await signUp(6, "10.7.0.2")).status()).toBe(201);
});

test("a stranger guessing passwords can't lock the owner out", async ({ playwright }) => {
  const from = async (ip: string) =>
    playwright.request.newContext({ baseURL: E2E.baseURL, extraHTTPHeaders: { "x-forwarded-for": ip } });
  const stranger = await from("10.8.0.66");
  const login = (api: APIRequestContext, password: string) =>
    api.post("/api/auth/login", { data: { email: "target@e2e.test", password } });

  for (let i = 0; i < 3; i++) expect((await login(stranger, "wrong-password")).status()).toBe(401);
  expect((await login(stranger, PASSWORD)).status()).toBe(429);

  const owner = await from("10.8.0.1");
  expect((await login(owner, PASSWORD)).status()).toBe(200);
  await Promise.all([stranger.dispose(), owner.dispose()]);
});

test("20 wrong passwords in an hour from many networks lock the email", async ({ playwright }) => {
  await createUser({ email: "spread@e2e.test" });
  for (let i = 0; i < 21; i++) {
    const api = await playwright.request.newContext({ baseURL: E2E.baseURL, extraHTTPHeaders: { "x-forwarded-for": `10.9.0.${i}` } });
    const response = await api.post("/api/auth/login", { data: { email: "spread@e2e.test", password: "wrong-password" } });
    expect(response.status(), `attempt ${i + 1}`).toBe(i < 20 ? 401 : 429);
    await api.dispose();
  }
  const owner = await playwright.request.newContext({ baseURL: E2E.baseURL, extraHTTPHeaders: { "x-forwarded-for": "10.9.1.1" } });
  const blocked = await owner.post("/api/auth/login", { data: { email: "spread@e2e.test", password: PASSWORD } });
  expect(blocked.status()).toBe(429);
  expect((await blocked.json()).message).toBe("Try again in 15 minutes.");
  await owner.dispose();
});
