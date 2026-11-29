/** Password check with a per-email lock: 3 wrong passwords lock the email for 5 minutes. */
import { HttpError } from "../http";
import { LoginAttemptModel } from "../models/login-attempt";
import { UserModel, type UserDoc } from "../models/user";
import { hashPassword, verifyPassword } from "./password";

const MAX_ATTEMPTS = 3;
const COUNT_WINDOW_MS = 15 * 60 * 1000;
const LOCK_MS = 5 * 60 * 1000;

// Unknown emails are checked against this, so they take as long as known ones.
let dummyHash: Promise<string> | undefined;

/** Counts the attempt BEFORE checking the password, so parallel guesses can't skip the limit. */
async function reserveAttempt(email: string, retry = true): Promise<number> {
  await LoginAttemptModel.deleteOne({ _id: email, expiresAt: { $lte: new Date() } });
  try {
    const attempt = await LoginAttemptModel.findOneAndUpdate(
      { _id: email },
      { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(Date.now() + COUNT_WINDOW_MS) } },
      { upsert: true, returnDocument: "after" },
    );
    return attempt!.count;
  } catch (error) {
    // Two first attempts can race to insert the same document.
    if (retry && (error as { code?: number }).code === 11000) return reserveAttempt(email, false);
    throw error;
  }
}

/** `email` must already be lowercased. */
export async function authenticate(email: string, password: string): Promise<UserDoc> {
  const count = await reserveAttempt(email);
  if (count > MAX_ATTEMPTS) throw new HttpError(429, "Try again in 5 minutes.");

  const user = await UserModel.findOne({ email }).select("+passwordHash").lean<UserDoc>();
  dummyHash ??= hashPassword("not-a-real-password");
  const matches = await verifyPassword(password, user?.passwordHash ?? (await dummyHash));

  if (user && matches) {
    await LoginAttemptModel.deleteOne({ _id: email });
    return user;
  }
  if (count >= MAX_ATTEMPTS) {
    await LoginAttemptModel.updateOne({ _id: email }, { expiresAt: new Date(Date.now() + LOCK_MS) });
  }
  throw new HttpError(401, "Incorrect email or password.", { attemptsLeft: Math.max(0, MAX_ATTEMPTS - count) });
}
