/**
 * Creates the demo accounts, an optional first admin and, optionally, demo reports.
 * Used by scripts/seed.ts. Must not import next/*.
 *
 * Sign-in is Google only. The demo accounts use the reserved .test domain, so no real Google
 * account can ever sign in as them; they only own the demo data. A real admin is added with
 * `--admin you@gmail.com` and signs in with that Google account.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import mongoose from "mongoose";
import type { ReportRecord } from "@/features/reports/types";
import { dbConnect } from "../db";
import { nextReportCode } from "../domain/codes";
import { historyEntry, type HistoryItem } from "../domain/history";
import { findMunicipality, MUNICIPALITIES } from "../domain/municipalities";
import { CounterModel } from "../models/counter";
import { FlagModel } from "../models/flag";
import { RatingModel } from "../models/rating";
import { ReportModel } from "../models/report";
import { migrateLegacyRatings } from "../services/rating";
import { NotificationModel } from "../models/notification";
import { UserModel, type UserDoc } from "../models/user";
import { backfillNotifications } from "../services/notifications";
import { savePhoto } from "../storage/photos";
import { DEMO_EVIDENCE, DEMO_FLAGS } from "./admin-data";
import { DEMO_REPORTS } from "./reports-data";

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

function demoHistory(r: ReportRecord, municipalityName: string): HistoryItem[] {
  const day = r.submittedAt.slice(0, 10);
  const at = (time: string) => new Date(`${day}T${time}:00+02:00`);
  const history = [
    historyEntry("submitted", "pending", { at: at("09:00"), by: { id: r.reporter.id, name: r.reporter.name } }),
  ];
  if (r.status === "pending" || r.status === "under_review") return history;
  if (r.status === "rejected") {
    return [...history, historyEntry("rejected", "rejected", { at: at("11:30"), note: "Duplicate report", by: SYSTEM })];
  }
  history.push(historyEntry("approved", "approved", { at: at("13:02"), note: "Published on the public map", by: SYSTEM }));
  if (r.status === "approved") return history;
  history.push(historyEntry("assigned", "in_progress", { at: at("15:40"), note: `Assigned to ${municipalityName}`, by: SYSTEM }));
  if (r.status === "resolved") {
    history.push(historyEntry("resolved", "resolved", { at: at("17:15"), note: "Completion evidence approved", by: SYSTEM }));
  }
  return history;
}

async function uploadImage(publicPath: string) {
  const data = await readFile(path.join(process.cwd(), "public", publicPath));
  return savePhoto(data, "image/jpeg");
}

async function seedDemo() {
  const resident = await UserModel.findOne({ email: "resident@baladeye.test" }).orFail();
  const codes = new Map<string, string>();
  const oldestFirst = [...DEMO_REPORTS].sort((a, b) => a.submittedAt.localeCompare(b.submittedAt));

  for (const r of oldestFirst) {
    const municipality =
      MUNICIPALITIES.find((m) => m.cities.includes(r.city)) ?? findMunicipality("m-mopwt")!;
    const assigned = r.status === "in_progress" || r.status === "resolved";
    const evidence = DEMO_EVIDENCE.find((e) => e.reportId === r.id);
    const mine = RESIDENT_REPORTS.includes(r.id);
    const code = await nextReportCode();
    codes.set(r.id, code);

    const report = await ReportModel.create({
      code,
      reporter: mine
        ? { id: resident.id, name: resident.fullName }
        : { id: r.reporter.id, name: r.reporter.name, phone: r.reporter.phone },
      category: r.category,
      title: r.title,
      description: r.description,
      address: `${r.locationName}`,
      city: r.city,
      latitude: r.latitude,
      longitude: r.longitude,
      photoFileId: r.imageUrl ? await uploadImage(r.imageUrl) : undefined,
      status: r.status,
      submittedAt: new Date(r.submittedAt),
      history: demoHistory(r, municipality.name),
      assignment: assigned
        ? { municipalityId: municipality.id, at: new Date(r.submittedAt), by: SYSTEM }
        : undefined,
      rejection:
        r.status === "rejected"
          ? {
              reason: "Duplicate report",
              message: "This issue was already reported. Please follow the original report for updates.",
              at: new Date(r.submittedAt),
              by: SYSTEM,
            }
          : undefined,
      evidence: evidence
        ? {
            status: evidence.status,
            photoFileId: await uploadImage(r.imageUrl ?? "/images/reports/streetlight.jpg"),
            comment: evidence.comment,
            submittedAt: new Date(evidence.submittedAt),
            submittedBy: { id: municipality.id, name: evidence.submittedBy },
            distanceFromPinM: evidence.distanceFromPinM,
            decision: evidence.decision
              ? { ...evidence.decision, at: new Date(evidence.decision.at), by: SYSTEM }
              : undefined,
          }
        : undefined,
    });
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
