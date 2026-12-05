/**
 * Password check with two locks:
 * - per email AND IP: 3 wrong passwords lock that IP out of that email for 5 minutes, so a
 *   stranger who knows your email can't lock YOU out by guessing from their own computer;
 * - per email: 20 wrong passwords in an hour, from any IPs, lock the email for 15 minutes
 *   (slows down guessing spread over many IPs).
 */
import { HttpError } from "../http";
import { LoginAttemptModel } from "../models/login-attempt";
import { consume, HOUR } from "../services/rate-limit";
import { UserModel, type UserDoc } from "../models/user";
import { hashPassword, verifyPassword } from "./password";

const MAX_ATTEMPTS = 3;
const COUNT_WINDOW_MS = 15 * 60 * 1000;
const LOCK_MS = 5 * 60 * 1000;
const EMAIL_FAILURES = 20;
const EMAIL_LOCK_MS = 15 * 60 * 1000;
const emailLockId = (email: string) => `email-lock:${email}`;

// Unknown emails are checked against this, so they take as long as known ones.
let dummyHash: Promise<string> | undefined;

/** Counts the attempt BEFORE checking the password, so parallel guesses can't skip the limit. */
async function reserveAttempt(key: string, retry = true): Promise<number> {
  await LoginAttemptModel.deleteOne({ _id: key, expiresAt: { $lte: new Date() } });
  try {
    const attempt = await LoginAttemptModel.findOneAndUpdate(
      { _id: key },
      { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(Date.now() + COUNT_WINDOW_MS) } },
      { upsert: true, returnDocument: "after" },
    );
    return attempt!.count;
  } catch (error) {
    // Two first attempts can race to insert the same document.
    if (retry && (error as { code?: number }).code === 11000) return reserveAttempt(key, false);
    throw error;
  }
}

/** `email` must already be lowercased; `ip` from clientIp(). */
export async function authenticate(email: string, password: string, ip: string): Promise<UserDoc> {
  if (await LoginAttemptModel.exists({ _id: emailLockId(email), expiresAt: { $gt: new Date() } })) {
    throw new HttpError(429, "Try again in 15 minutes.");
  }
  const key = `${email}|${ip}`;
  const count = await reserveAttempt(key);
  if (count > MAX_ATTEMPTS) throw new HttpError(429, "Try again in 5 minutes.");

  const user = await UserModel.findOne({ email }).select("+passwordHash").lean<UserDoc>();
  dummyHash ??= hashPassword("not-a-real-password");
  const matches = await verifyPassword(password, user?.passwordHash ?? (await dummyHash));

  if (user && matches) {
    await LoginAttemptModel.deleteOne({ _id: key });
    return user;
  }
  if (count >= MAX_ATTEMPTS) {
    await LoginAttemptModel.updateOne({ _id: key }, { expiresAt: new Date(Date.now() + LOCK_MS) });
  }
  // The allowance is one below the cap, so the 20th wrong password is the one that locks.
  if (!(await consume(`login-fail:${email}`, 1, EMAIL_FAILURES - 1, HOUR))) {
    await LoginAttemptModel.updateOne(
      { _id: emailLockId(email) },
      { $set: { count: 0, expiresAt: new Date(Date.now() + EMAIL_LOCK_MS) } },
      { upsert: true },
    );
  }
  throw new HttpError(401, "Incorrect email or password.", { attemptsLeft: Math.max(0, MAX_ATTEMPTS - count) });
}
