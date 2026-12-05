/** The signed httpOnly session cookie. The role is always read from the database. */
import { isValidObjectId } from "mongoose";
import { cookies } from "next/headers";
import { cache } from "react";
import { dbConnect } from "../db";
import { HttpError } from "../http";
import { UserModel, type UserDoc, type UserRole } from "../models/user";
import { createToken, readToken } from "./token";

export const SESSION_COOKIE = "be_session";

const HOUR = 60 * 60;
const REMEMBERED_SECONDS = 30 * 24 * HOUR;
const BROWSER_SESSION_SECONDS = 12 * HOUR;

export interface SessionUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  district?: string;
  municipalityId?: string;
}

export function toSessionUser(user: UserDoc): SessionUser {
  return {
    id: user._id.toString(),
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    district: user.district,
    municipalityId: user.municipalityId,
  };
}

export async function startSession(userId: string, remember: boolean) {
  const seconds = remember ? REMEMBERED_SECONDS : BROWSER_SESSION_SECONDS;
  (await cookies()).set(SESSION_COOKIE, createToken(userId, Date.now() + seconds * 1000), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && process.env.SESSION_COOKIE_INSECURE !== "1",
    path: "/",
    // Without maxAge the cookie ends when the browser closes.
    maxAge: remember ? seconds : undefined,
  });
}

export async function endSession() {
  (await cookies()).delete(SESSION_COOKIE);
}

/** The signed-in user, or null. Looked up once per server render. */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const session = token ? readToken(token) : null;
  if (!session || !isValidObjectId(session.uid)) return null;
  await dbConnect();
  const user = await UserModel.findById(session.uid).lean<UserDoc>();
  if (!user) return null;
  // A password change (reset) ends every session that started before it.
  if (user.passwordChangedAt && session.iat < user.passwordChangedAt.getTime()) return null;
  return toSessionUser(user);
});

/** For API routes: 401 when signed out, 403 for the wrong role. */
export async function requireUser(...roles: UserRole[]): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) throw new HttpError(401, "Please log in to continue.");
  if (roles.length && !roles.includes(user.role)) throw new HttpError(403, "You don't have access to this.");
  return user;
}
