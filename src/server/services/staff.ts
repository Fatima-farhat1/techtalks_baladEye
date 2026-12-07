/**
 * Staff accounts for the admin console's Staff page. Admins and municipality staff sign in with
 * Google like everyone else; an admin adds their email here first (an invite), and the Google
 * account with that verified email gets the role (services/accounts.ts links it).
 * Must not import next/*.
 */
import type { z } from "zod";
import { findMunicipality } from "../domain/municipalities";
import { HttpError } from "../http";
import type { Actor } from "../models/report";
import { UserModel, type UserDoc } from "../models/user";
import type { staffInvite, staffRoleChange } from "../validation/admin";

export interface StaffMember {
  id: string;
  email: string;
  name: string;
  username?: string;
  usernameAr?: string;
  role: "admin" | "municipality";
  municipality?: string;
  municipalityId?: string;
  /** False until they first sign in with Google. */
  joined: boolean;
}

export async function listStaff(): Promise<StaffMember[]> {
  const users = await UserModel.find({ role: { $in: ["admin", "municipality"] } })
    .sort({ role: 1, email: 1 })
    .lean<UserDoc[]>();
  return users.map((u) => ({
    id: u._id.toString(),
    email: u.email,
    name: u.fullName,
    username: u.username,
    usernameAr: u.usernameAr,
    role: u.role as StaffMember["role"],
    municipality: u.municipalityId ? findMunicipality(u.municipalityId)?.name : undefined,
    municipalityId: u.municipalityId,
    joined: Boolean(u.googleId),
  }));
}

/**
 * Gives an email a staff role in the users collection: a new invite, an existing resident
 * promoted, or municipality staff made an admin. Roles are read from MongoDB on every request,
 * so the change takes effect at once.
 */
export async function addStaff(input: z.infer<typeof staffInvite>, _by: Actor): Promise<{ message: string }> {
  const update =
    input.role === "admin"
      ? { $set: { role: "admin" }, $unset: { municipalityId: "" } }
      : { $set: { role: "municipality", municipalityId: input.municipalityId } };
  const existing = await UserModel.findOne({ email: input.email }).lean<UserDoc>();
  if (existing) {
    const promotable = existing.role === "resident" || (existing.role === "municipality" && input.role === "admin");
    if (!promotable) throw new HttpError(409, existing.role === "admin" ? "This email is already an admin." : "This email is already staff.");
    // Only from the role just read, so a concurrent change isn't overwritten.
    const done = await UserModel.updateOne({ _id: existing._id, role: existing.role }, update);
    if (!done.modifiedCount) throw new HttpError(409, "This account changed meanwhile. Reload and try again.");
    return { message: input.role === "admin" ? "Made an admin." : "Added as staff." };
  }
  const role = { role: input.role, ...(input.role === "municipality" && { municipalityId: input.municipalityId }) };
  try {
    await UserModel.create({ email: input.email, ...role });
  } catch (error) {
    if ((error as { code?: number }).code === 11000) throw new HttpError(409, "This email is already staff.");
    throw error;
  }
  return { message: "Added. They can now sign in with Google as staff." };
}

/**
 * Takes the staff role away at once (roles are read on every request). Someone who never
 * signed in is deleted; anyone else stays as a resident, so their history keeps its author.
 */
export async function removeStaff(id: string, by: Actor): Promise<{ message: string }> {
  if (id === by.id) throw new HttpError(409, "You can't remove yourself. Ask another admin.");
  const user = await UserModel.findById(id).lean<UserDoc>();
  if (!user || user.role === "resident") throw new HttpError(404, "This staff member no longer exists.");
  if (user.role === "admin" && (await UserModel.countDocuments({ role: "admin" })) <= 1) {
    throw new HttpError(409, "Keep at least one admin.");
  }
  if (!user.googleId) await UserModel.deleteOne({ _id: user._id, googleId: { $exists: false } });
  else await UserModel.updateOne({ _id: user._id }, { $set: { role: "resident" }, $unset: { municipalityId: "" } });
  return { message: "Removed from staff." };
}

/**
 * Changes a staff member's role in place (admin <-> municipality staff, or another
 * municipality), so nobody has to be removed and added again. Takes effect at once.
 */
export async function changeStaffRole(id: string, input: z.infer<typeof staffRoleChange>, by: Actor): Promise<{ message: string }> {
  if (id === by.id) throw new HttpError(409, "You can't change your own role. Ask another admin.");
  const user = await UserModel.findById(id).lean<UserDoc>();
  if (!user || user.role === "resident") throw new HttpError(404, "This staff member no longer exists.");
  if (user.role === input.role && (input.role === "admin" || user.municipalityId === input.municipalityId)) {
    throw new HttpError(409, "This staff member already has that role.");
  }
  if (user.role === "admin" && input.role !== "admin" && (await UserModel.countDocuments({ role: "admin" })) <= 1) {
    throw new HttpError(409, "Keep at least one admin.");
  }
  const update =
    input.role === "admin"
      ? { $set: { role: "admin" }, $unset: { municipalityId: "" } }
      : { $set: { role: "municipality", municipalityId: input.municipalityId } };
  // Only from the state just read, so a concurrent change isn't overwritten.
  const done = await UserModel.updateOne({ _id: user._id, role: user.role, municipalityId: user.municipalityId ?? { $exists: false } }, update);
  if (!done.modifiedCount) throw new HttpError(409, "This account changed meanwhile. Reload and try again.");
  return { message: input.role === "admin" ? "Role changed to admin." : "Role changed to municipality staff." };
}
