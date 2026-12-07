/**
 * DEMO sign-in with a username and password, for machines where Google's callback cannot reach
 * the app (a forwarded port). Off unless DEMO_LOGIN=1; never enable it in production.
 */
import { dbConnect } from "../db";
import { hashPassword } from "./password";
import { UserModel, type UserRole } from "../models/user";

export const demoLoginEnabled = () => process.env.DEMO_LOGIN === "1" && process.env.NODE_ENV !== "production";

const DEMO_USERS: { username: string; password: string; role: UserRole; fullName: string; usernameAr: string; municipalityId?: string }[] = [
  { username: "abbas", password: "Abbas123", role: "admin", fullName: "Abbas", usernameAr: "عباس" },
  { username: "fatima", password: "Fatima123", role: "resident", fullName: "Fatima", usernameAr: "فاطمة" },
  { username: "hussein", password: "Hussein123", role: "municipality", fullName: "Hussein", usernameAr: "حسين", municipalityId: "m-beirut" },
  { username: "afif", password: "Afif123", role: "resident", fullName: "Afif", usernameAr: "عفيف" },
];

/** The user id for a correct demo username + password (the account is created on first use), else null. */
export async function demoAuthorize(username: unknown, password: unknown): Promise<string | null> {
  if (!demoLoginEnabled() || typeof username !== "string" || typeof password !== "string") return null;
  const demo = DEMO_USERS.find((u) => u.username === username.trim().toLowerCase());
  // "Fatima 123" with a space is accepted too.
  if (!demo || password.replace(/\s/g, "") !== demo.password) return null;
  await dbConnect();
  const { password: _pw, ...fields } = demo;
  void _pw;
  const user = await UserModel.findOneAndUpdate(
    { email: `${demo.username}@demo.baladeye.test` },
    { $set: { ...fields, acceptedTermsAt: new Date(), passwordHash: await hashPassword(demo.password), passwordSetAt: new Date() } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
  return user._id.toString();
}
