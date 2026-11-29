import { hashPassword } from "@/server/auth/password";
import { UserModel, type UserRole } from "@/server/models/user";

export const PASSWORD = "Passw0rd!e2e";
let passwordHash: Promise<string> | undefined;

export async function createUser(input: {
  email: string;
  role?: UserRole;
  fullName?: string;
  municipalityId?: string;
}) {
  passwordHash ??= hashPassword(PASSWORD);
  const user = await UserModel.create({
    fullName: "Test Resident",
    role: "resident",
    ...input,
    passwordHash: await passwordHash,
  });
  return { id: user._id.toString(), email: user.email, name: user.fullName };
}
