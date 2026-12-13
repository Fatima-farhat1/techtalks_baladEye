/**
 * Fixed-window limits stored in MongoDB, so they hold across serverless instances.
 * Counted BEFORE the work is done, so parallel requests can't slip past the limit.
 * Must not import next/*.
 */
import { HttpError } from "../http";
import { RateLimitModel } from "../models/rate-limit";

export const MINUTE = 60 * 1000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

const isDuplicate = (error: unknown) => (error as { code?: number }).code === 11000;

/**
 * Uses `amount` of the allowance `limit` per `windowMs` for `key`.
 * Returns false (and uses nothing) when that would go over the limit.
 */
export async function consume(key: string, amount: number, limit: number, windowMs: number, retry = true): Promise<boolean> {
  const start = Math.floor(Date.now() / windowMs) * windowMs;
  const _id = `${key}:${start}`;
  let doc;
  try {
    doc = await RateLimitModel.findOneAndUpdate(
      { _id },
      { $inc: { used: amount }, $setOnInsert: { expiresAt: new Date(start + windowMs) } },
      { upsert: true, returnDocument: "after" },
    );
  } catch (error) {
    // Two first requests of a window can race to insert the same document.
    if (retry && isDuplicate(error)) return consume(key, amount, limit, windowMs, false);
    throw error;
  }
  if (doc!.used <= limit) return true;
  await RateLimitModel.updateOne({ _id }, { $inc: { used: -amount } });
  return false;
}

/** Like consume(), but answers 429 with `message` when the limit is reached. */
export async function enforceLimit(key: string, limit: number, windowMs: number, message: string) {
  if (!(await consume(key, 1, limit, windowMs))) throw new HttpError(429, message);
}

/** Contact and misuse forms: signed-in people get their own allowance, others share their network's. */
export const supportLimitKey = (userId: string | undefined, ip: string) =>
  userId ? `support:user:${userId}` : `support:ip:${ip}`;

/** A generous ceiling on all signed-in senders of one network, against many accounts used by one person. */
export const enforceAccountsLimit = (ip: string) =>
  enforceLimit(`support:accounts:${ip}`, 30, HOUR, "Too many messages from your network. Please try again in an hour.");
