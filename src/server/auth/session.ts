/**
 * Who is signed in. The Auth.js session (src/auth.ts) only says which user or which Google
 * account; the user, role included, is always read from the database.
 */
import { isValidObjectId } from "mongoose";
import { cache } from "react";
import { auth, signOut } from "@/auth";
import { dbConnect } from "../db";
import { HttpError } from "../http";
import { UserModel, type UserDoc, type UserRole } from "../models/user";
import { needsWelcome, type GoogleIdentity } from "../services/accounts";

export interface SessionUser {
  id: string;
  email: string;
  fullName: string;
  username: string;
  usernameAr: string;
  role: UserRole;
  district?: string;
  municipalityId?: string;
}

export function toSessionUser(user: UserDoc): SessionUser {
  return {
    id: user._id.toString(),
    email: user.email,
    fullName: user.fullName || user.username || "",
    username: user.username ?? "",
    usernameAr: user.usernameAr ?? "",
    role: user.role,
    district: user.district,
    municipalityId: user.municipalityId,
  };
}

/**
 * - none: signed out (or the account was deleted)
 * - new: signed in with Google for the first time, no account until they pick a username
 * - welcome: an account without a username or password yet (an older account or a staff invite)
 * - user: fully signed in
 */
export type SignInState =
  | { kind: "none" }
  | { kind: "new"; google: GoogleIdentity }
  | { kind: "welcome"; user: UserDoc }
  | { kind: "user"; user: SessionUser };

/** Looked up once per server render. */
export const getSignInState = cache(async (): Promise<SignInState> => {
  const session = await auth();
  if (session?.uid && isValidObjectId(session.uid)) {
    await dbConnect();
    const user = await UserModel.findById(session.uid, "+passwordHash").lean<UserDoc>();
    if (!user) return { kind: "none" };
    // The hash never leaves this function.
    const { passwordHash: _hash, ...rest } = user;
    void _hash;
    return needsWelcome(user) ? { kind: "welcome", user: rest } : { kind: "user", user: toSessionUser(rest) };
  }
  if (session?.pending) return { kind: "new", google: session.pending };
  return { kind: "none" };
});

/** The signed-in user, or null (also null until a username is chosen). */
export async function getSessionUser(): Promise<SessionUser | null> {
  const state = await getSignInState();
  return state.kind === "user" ? state.user : null;
}

export async function endSession() {
  await signOut({ redirect: false });
}

/** For API routes: 401 when signed out, 403 for the wrong role. */
export async function requireUser(...roles: UserRole[]): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) throw new HttpError(401, "Please log in to continue.");
  if (roles.length && !roles.includes(user.role)) throw new HttpError(403, "You don't have access to this.");
  return user;
}
