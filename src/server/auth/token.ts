/** Signed session token: base64url({uid,iat,exp}) + "." + HMAC-SHA256. */
import { createHmac, timingSafeEqual } from "node:crypto";

function secret() {
  const value = process.env.SESSION_SECRET;
  if (value) return value;
  if (process.env.NODE_ENV === "production") throw new Error("SESSION_SECRET is not set.");
  return "dev-only-session-secret";
}

const sign = (payload: string) => createHmac("sha256", secret()).update(payload).digest("base64url");

export function createToken(uid: string, expiresAt: number): string {
  const payload = Buffer.from(JSON.stringify({ uid, iat: Date.now(), exp: expiresAt })).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

/**
 * The user id and when the token was issued (`iat`, 0 for tokens made before it was added),
 * or null if the token is forged, malformed or expired.
 */
export function readToken(token: string): { uid: string; iat: number } | null {
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra !== undefined) return null;
  const expected = Buffer.from(sign(payload));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const { uid, iat, exp } = JSON.parse(Buffer.from(payload, "base64url").toString()) as {
      uid?: unknown;
      iat?: unknown;
      exp?: unknown;
    };
    if (typeof uid !== "string" || typeof exp !== "number" || exp <= Date.now()) return null;
    return { uid, iat: typeof iat === "number" ? iat : 0 };
  } catch {
    return null;
  }
}
