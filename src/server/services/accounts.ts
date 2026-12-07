/**
 * Google accounts and BaladEye users. Sign-in itself is Auth.js (src/auth.ts); this decides
 * which user a Google account is, and creates the account when a newcomer picks a username.
 * Must not import next/*.
 */
import { passwordChangeSchema, passwordSignInSchema, welcomeSchema } from "@/lib/validation/auth";
import { hashPassword, isPasswordHash, verifyPassword } from "../auth/password";
import { dbConnect } from "../db";
import { HttpError } from "../http";
import { UserModel, type UserDoc } from "../models/user";
import { consume, MINUTE } from "./rate-limit";

/** What Google told us at sign-in (from the verified ID token). */
export interface GoogleIdentity {
  sub: string;
  email: string;
  name: string;
}

export type LinkResult = { kind: "linked"; userId: string } | { kind: "new" } | { kind: "conflict" };

/**
 * Called on every Google sign-in, with an email Google has verified. Finds the user by Google
 * id, else by email: an existing account or a staff invite gets this Google account linked.
 * "conflict": the email belongs to a user already linked to a different Google account.
 */
export async function linkGoogleAccount(google: GoogleIdentity): Promise<LinkResult> {
  await dbConnect();
  const linked = await UserModel.findOne({ googleId: google.sub }).select("_id").lean<Pick<UserDoc, "_id">>();
  if (linked) return { kind: "linked", userId: linked._id.toString() };

  const byEmail = await UserModel.findOne({ email: google.email }).lean<UserDoc>();
  if (!byEmail) return { kind: "new" };
  if (byEmail.googleId) return { kind: "conflict" };
  // Only while still unlinked, so two sign-ins at once can't link two Google accounts.
  const updated = await UserModel.findOneAndUpdate(
    { _id: byEmail._id, googleId: { $exists: false } },
    { $set: { googleId: google.sub, ...(!byEmail.fullName && google.name && { fullName: google.name }) } },
  ).lean<UserDoc>();
  return updated ? { kind: "linked", userId: byEmail._id.toString() } : { kind: "conflict" };
}

export async function findUserIdByGoogleId(sub: string): Promise<string | null> {
  await dbConnect();
  const user = await UserModel.findOne({ googleId: sub }).select("_id").lean<Pick<UserDoc, "_id">>();
  return user?._id.toString() ?? null;
}

/**
 * A user who must still choose a username and password: a newcomer's staff invite, or any
 * account made before passwords existed. Needs `passwordHash` selected (`+passwordHash`).
 */
export const needsWelcome = (user: Pick<UserDoc, "username" | "passwordHash">) =>
  !user.username || !isPasswordHash(user.passwordHash);

/** Not yet set up: no username or no (current-format) password. */
const NOT_SET_UP = { $or: [{ username: { $exists: false } }, { passwordHash: { $not: /^scrypt\$/ } }] };

/** `arabic`: the Arabic username is the one taken (the form marks that field). */
const usernameTaken = (arabic = false) =>
  new HttpError(409, arabic ? "This Arabic username is taken. Try another one." : "This username is taken. Try another one.");
const isDuplicate = (error: unknown, field: string) =>
  (error as { code?: number; keyPattern?: Record<string, unknown> }).code === 11000 &&
  Boolean((error as { keyPattern?: Record<string, unknown> }).keyPattern?.[field]);

/**
 * The "choose your username and password" step. `existing`: a linked user without a username
 * or password (an older account or a staff invite), who may keep or change the username they
 * had; otherwise `google` is a newcomer, whose resident account is stored now. Residents must
 * accept the guidelines and privacy policy once.
 */
export async function completeWelcome(
  who: { existing: UserDoc } | { google: GoogleIdentity },
  input: unknown,
): Promise<string> {
  const values = welcomeSchema.parse(input);
  await dbConnect();
  const resident = "google" in who || who.existing.role === "resident";
  const mustAcceptTerms = resident && ("google" in who || !who.existing.acceptedTermsAt);
  if (mustAcceptTerms && !values.terms) throw new HttpError(400, "Please accept the guidelines and privacy policy to continue.");
  // English, Arabic or both. `username` holds the English one, or the Arabic one when it is the only
  // one; `usernameAr` holds the Arabic one when there are both (shown when the site is in Arabic).
  const chosen = [values.username, values.usernameAr].filter(Boolean);
  const notMe = "existing" in who ? { _id: { $ne: who.existing._id } } : {};
  // Unique across both fields of every account.
  for (const name of chosen) {
    if (await UserModel.exists({ $or: [{ username: name }, { usernameAr: name }], ...notMe })) throw usernameTaken(name === values.usernameAr && name !== values.username);
  }
  const both = Boolean(values.username && values.usernameAr);

  const details = {
    username: values.username || values.usernameAr,
    ...(both && { usernameAr: values.usernameAr }),
    passwordHash: await hashPassword(values.password),
    passwordSetAt: new Date(),
    ...(resident && values.district && { district: values.district }),
    ...(mustAcceptTerms && { acceptedTermsAt: new Date() }),
  };
  try {
    if ("existing" in who) {
      // Only while still not set up: a second tab can't change it afterwards.
      const done = await UserModel.updateOne(
        { _id: who.existing._id, ...NOT_SET_UP },
        { $set: details, ...(!both && { $unset: { usernameAr: "" } }) },
      );
      if (!done.matchedCount) throw new HttpError(409, "You have already chosen a username and password.");
      return who.existing._id.toString();
    }
    const user = await UserModel.create({
      email: who.google.email,
      fullName: who.google.name,
      googleId: who.google.sub,
      role: "resident",
      ...details,
    });
    return user._id.toString();
  } catch (error) {
    if (isDuplicate(error, "username")) throw usernameTaken();
    if (isDuplicate(error, "usernameAr")) throw usernameTaken(true);
    // The same person submitted twice (two tabs): their account already exists.
    if ("google" in who && (isDuplicate(error, "googleId") || isDuplicate(error, "email"))) {
      throw new HttpError(409, "Your account already exists. Continue to sign in.");
    }
    throw error;
  }
}

/** Thrown by authorizePassword when too many attempts were made; the message is shown as is. */
export class TooManyAttempts extends Error {}

const ATTEMPTS_PER_ACCOUNT = 10;
const ATTEMPTS_PER_NETWORK = 50;
const ATTEMPT_WINDOW = 15 * MINUTE;

/**
 * Username (or email) + password sign-in. The user id, or null for any wrong combination
 * (never says which part was wrong). Attempts are limited per account and per network.
 */
export async function authorizePassword(input: unknown, network: string): Promise<string | null> {
  const parsed = passwordSignInSchema.safeParse(input);
  if (!parsed.success) return null;
  const { identifier, password } = parsed.data;
  await dbConnect();
  const allowed =
    (await consume(`login:id:${identifier}`, 1, ATTEMPTS_PER_ACCOUNT, ATTEMPT_WINDOW)) &&
    (await consume(`login:net:${network}`, 1, ATTEMPTS_PER_NETWORK, ATTEMPT_WINDOW));
  if (!allowed) throw new TooManyAttempts("Too many sign-in attempts. Wait 15 minutes, or continue with Google.");
  const user = await UserModel.findOne(
    identifier.includes("@") ? { email: identifier } : { $or: [{ username: identifier }, { usernameAr: identifier }] },
  )
    .select("+passwordHash")
    .lean<UserDoc>();
  // Hash anyway when there is no such user, so the answer takes as long either way.
  const ok = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);
  return ok && user && !needsWelcome(user) ? user._id.toString() : null;
}

/** A real hash of a random password, for timing only. */
const DUMMY_HASH = "scrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA==$" + Buffer.alloc(64).toString("base64");

/** A signed-in user sets a new password (also how someone who forgot it, and used Google, resets it). */
export async function changePassword(userId: string, input: unknown): Promise<{ message: string }> {
  const { password } = passwordChangeSchema.parse(input);
  await dbConnect();
  const done = await UserModel.updateOne(
    { _id: userId },
    { $set: { passwordHash: await hashPassword(password), passwordSetAt: new Date() } },
  );
  if (!done.matchedCount) throw new HttpError(404, "Your account no longer exists.");
  return { message: "Password changed." };
}
