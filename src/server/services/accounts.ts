/**
 * Google accounts and BaladEye users. Sign-in itself is Auth.js (src/auth.ts); this decides
 * which user a Google account is, and creates the account when a newcomer picks a username.
 * Must not import next/*.
 */
import { welcomeSchema } from "@/lib/validation/auth";
import { dbConnect } from "../db";
import { HttpError } from "../http";
import { UserModel, type UserDoc } from "../models/user";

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

/** A user who has signed in but not yet chosen a username. */
export const needsWelcome = (user: Pick<UserDoc, "username">) => !user.username;

const usernameTaken = () => new HttpError(409, "This username is taken. Try another one.");
const usernameArTaken = () => new HttpError(409, "This Arabic username is taken. Try another one.");
const isDuplicate = (error: unknown, field: string) =>
  (error as { code?: number; keyPattern?: Record<string, unknown> }).code === 11000 &&
  Boolean((error as { keyPattern?: Record<string, unknown> }).keyPattern?.[field]);

/**
 * The "choose your username" step. `existing`: a linked user without a username (an older
 * account or a staff invite); otherwise `google` is a newcomer, whose resident account is
 * stored now. Residents must accept the guidelines and privacy policy once.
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
  if (await UserModel.exists({ username: values.username })) throw usernameTaken();
  if (await UserModel.exists({ usernameAr: values.usernameAr })) throw usernameArTaken();

  const details = {
    username: values.username,
    usernameAr: values.usernameAr,
    ...(resident && values.district && { district: values.district }),
    ...(mustAcceptTerms && { acceptedTermsAt: new Date() }),
  };
  try {
    if ("existing" in who) {
      // Only if still without a username: a second tab can't change it afterwards.
      const done = await UserModel.updateOne({ _id: who.existing._id, username: { $exists: false } }, { $set: details });
      if (!done.matchedCount) throw new HttpError(409, "You have already chosen a username.");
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
    if (isDuplicate(error, "usernameAr")) throw usernameArTaken();
    // The same person submitted twice (two tabs): their account already exists.
    if ("google" in who && (isDuplicate(error, "googleId") || isDuplicate(error, "email"))) {
      throw new HttpError(409, "Your account already exists. Continue to sign in.");
    }
    throw error;
  }
}
