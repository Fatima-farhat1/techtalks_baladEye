/**
 * Creates the demo accounts, an optional first admin and, optionally, demo reports.
 * Used by scripts/seed.ts. Must not import next/*.
 *
 * Sign-in is Google only. The demo accounts use the reserved .test domain, so no real Google
 * account can ever sign in as them; they only own the demo data. A real admin is added with
 * `--admin you@gmail.com` and signs in with that Google account.
 */
import mongoose from "mongoose";
import { dbConnect } from "../db";
import { CounterModel } from "../models/counter";
import { FlagModel } from "../models/flag";
import { RatingModel } from "../models/rating";
import { ReportModel } from "../models/report";
import { migrateLegacyRatings } from "../services/rating";
import { NotificationModel } from "../models/notification";
import { UserModel, type UserDoc } from "../models/user";
import { backfillNotifications } from "../services/notifications";
import { insertReport, STARTER_REPORTS } from "./add-reports";
import { DEMO_FLAGS } from "./admin-data";

const ACCOUNTS: Array<Pick<UserDoc, "email" | "fullName" | "username" | "usernameAr" | "role" | "district" | "municipalityId">> = [
  { email: "admin@baladeye.test", fullName: "Admin User", username: "demo_moderator", usernameAr: "حساب_تجريبي", role: "admin", district: "Beirut" },
  { email: "resident@baladeye.test", fullName: "Rana Haddad", username: "rana_haddad", usernameAr: "رنا_حداد", role: "resident", district: "Beirut" },
  { email: "municipality@baladeye.test", fullName: "Beirut Crew", username: "beirut_crew", usernameAr: "فرقة_بيروت", role: "municipality", district: "Beirut", municipalityId: "m-beirut" },
];

/** Demo reports that belong to the demo resident (the rest have placeholder reporters). */
const RESIDENT_REPORTS = ["r-1001", "r-1006", "r-9001", "r-9003", "r-9006"];

const SYSTEM = { id: "seed", name: "Admin", role: "admin" };

async function seedUsers() {
  // The old demo admin was on a real domain (admin.com): with Google sign-in its owner could
  // have become an admin. Removed unless someone already linked it.
  await UserModel.deleteOne({ email: "taken@admin.com", googleId: { $exists: false } });
  for (const account of ACCOUNTS) {
    await UserModel.updateOne({ email: account.email }, { $set: account }, { upsert: true });
  }
}

/** A staff invite: the owner of this Google account becomes an admin when they first sign in. */
async function inviteAdmin(email: string) {
  const address = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) throw new Error(`Not an email address: ${email}`);
  await UserModel.updateOne({ email: address }, { $set: { role: "admin" }, $unset: { municipalityId: "" } }, { upsert: true });
  return address;
}

/**
 * Removes password hashes from the old (pre-Google) password system and its reset
 * and login-attempt records. Current passwords are kept. Safe to run again.
 */
export async function removeLegacyPasswords() {
  // Only hashes from the old password system; passwords set since (scrypt$...) are kept.
  await UserModel.collection.updateMany({ passwordHash: { $exists: true, $not: /^scrypt\$/ } }, { $unset: { passwordHash: "", passwordChangedAt: "" } });
  const db = mongoose.connection.db!;
  const names = new Set((await db.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name));
  for (const name of ["passwordresets", "loginattempts"]) if (names.has(name)) await db.dropCollection(name);
}

async function seedDemo() {
  const resident = await UserModel.findOne({ email: "resident@baladeye.test" }).orFail();
  const codes = new Map<string, string>();

  for (const r of STARTER_REPORTS) {
    const mine = RESIDENT_REPORTS.includes(r.id);
    const report = await insertReport(
      r,
      mine
        ? { id: resident.id, name: resident.fullName }
        : { id: r.reporter.id, name: r.reporter.name, phone: r.reporter.phone },
    );
    codes.set(r.id, report.code);
    // The demo resident's bell starts with the updates on their reports.
    if (mine) await backfillNotifications(report.toObject());
  }

  for (const { reportId, note, resolvedAt, ...flag } of DEMO_FLAGS.map((f) => ({ note: undefined, resolvedAt: undefined, ...f }))) {
    await FlagModel.create({
      ...flag,
      reportCode: codes.get(reportId)!,
      flaggedAt: new Date(flag.flaggedAt),
      resolution: note ? { note, at: new Date(resolvedAt!), by: SYSTEM } : undefined,
    });
  }
}

export async function seedDatabase(options: { demo: boolean; reset: boolean; admin?: string }) {
  await dbConnect();

  if (options.reset) {
    if (process.env.NODE_ENV === "production") throw new Error("Refusing to reset a production database.");
    const collections = await mongoose.connection.db!.collections();
    await Promise.all(collections.map((c) => c.deleteMany({})));
  }
  await Promise.all([UserModel, ReportModel, FlagModel, CounterModel, NotificationModel, RatingModel].map((m) => m.syncIndexes()));
  await removeLegacyPasswords();
  await migrateLegacyRatings();
  await seedUsers();
  const admin = options.admin ? await inviteAdmin(options.admin) : null;

  if (options.demo) {
    if (await ReportModel.exists({})) {
      throw new Error("Reports already exist. Add --reset to replace them with the demo data.");
    }
    await seedDemo();
  }
  return {
    accounts: [
      ...ACCOUNTS.map((a) => `${a.email} (${a.role}, demo data only: cannot sign in)`),
      ...(admin ? [`${admin} (admin: sign in with this Google account)`] : []),
    ],
  };
}
