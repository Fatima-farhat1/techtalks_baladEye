/** Contact and misuse limits are per account when signed in, per network for signed-out visitors. */
import { expect, test, type APIRequestContext } from "@playwright/test";
import { RateLimitModel } from "@/server/models/rate-limit";
import { apiAs } from "./helpers/auth";
import { resetDb } from "./helpers/db";
import { createUser } from "./helpers/factories";

const IP = "10.9.9.9";
const contactBody = { name: "Sami", email: "sami@e2e.test", topic: "Other", message: "Hello there, a question." };
const misuseBody = { type: "A report has a fake or wrong location", description: "The pin is nowhere near the road." };

let first: APIRequestContext;
let second: APIRequestContext;

test.beforeAll(async ({ playwright }) => {
  await resetDb();
  await createUser({ email: "first@e2e.test" });
  await createUser({ email: "second@e2e.test" });
  first = await apiAs(playwright, "first@e2e.test");
  second = await apiAs(playwright, "second@e2e.test");
});

test.beforeEach(async () => {
  await RateLimitModel.deleteMany({});
});

const contact = async (api: APIRequestContext, ip = IP) =>
  (await api.post("/api/contact", { data: contactBody, headers: { "x-forwarded-for": ip } })).status();
const misuse = async (api: APIRequestContext) =>
  (await api.post("/api/misuse-reports", { data: misuseBody, headers: { "x-forwarded-for": IP } })).status();

const five = async (send: () => Promise<number>) => {
  for (let i = 0; i < 5; i++) expect(await send()).toBe(201);
};

test("two accounts on one network each have their own limit", async () => {
  await five(() => contact(first));
  expect(await contact(first)).toBe(429);
  await five(() => contact(second));
});

test("an account is not blocked by its network's anonymous limit", async ({ request }) => {
  await five(() => contact(request));
  expect(await contact(request)).toBe(429);
  expect(await contact(first)).toBe(201);
});

test("contact and misuse share one allowance per account", async () => {
  for (let i = 0; i < 3; i++) expect(await contact(first)).toBe(201);
  for (let i = 0; i < 2; i++) expect(await misuse(first)).toBe(201);
  expect(await contact(first)).toBe(429);
});

test("signed-out visitors are still limited per network", async ({ request }) => {
  await five(() => contact(request));
  expect(await contact(request)).toBe(429);
  expect(await contact(request, "10.8.8.8")).toBe(201);
});
