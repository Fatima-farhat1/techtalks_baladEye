import type { User } from "@/types";
import { hashPassword } from "../auth/password";
import type { SessionUser } from "../auth/session";
import { HttpError } from "../http";
import { UserModel, type UserDoc } from "../models/user";

/** The user object the browser receives. */
export function toClientUser(user: SessionUser): User {
  return { id: user.id, fullName: user.fullName, email: user.email, role: user.role, district: user.district };
}

/** Public sign-up always creates a resident. */
export async function registerResident(input: { fullName: string; email: string; password: string }): Promise<UserDoc> {
  const taken = () => new HttpError(409, "An account with this email already exists.");
  if (await UserModel.exists({ email: input.email })) throw taken();
  try {
    const user = await UserModel.create({
      fullName: input.fullName,
      email: input.email,
      passwordHash: await hashPassword(input.password),
      role: "resident",
    });
    return user.toObject();
  } catch (error) {
    if ((error as { code?: number }).code === 11000) throw taken();
    throw error;
  }
}
