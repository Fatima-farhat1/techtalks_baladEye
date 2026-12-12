import type { ReportCategory, ReportStatus } from "@/features/reports/types";
import { nextReportCode } from "@/server/domain/codes";
import { historyEntry } from "@/server/domain/history";
import { ReportModel, type ReportEvidence } from "@/server/models/report";
import { hashPassword } from "@/server/auth/password";
import { UserModel, type UserRole } from "@/server/models/user";
import { savePhoto } from "@/server/storage/photos";
import { jpeg } from "./files";

/** "rana.h@e2e.test" -> "rana_h". */
export const usernameFor = (email: string) => email.split("@")[0].toLowerCase().replace(/[^a-z0-9_]+/g, "_").slice(0, 20).padEnd(3, "_");

/** The password every test account gets unless told otherwise. */
export const TEST_PASSWORD = "Password123";
let testHash: Promise<string> | undefined;
const hashFor = (password: string) =>
  password === TEST_PASSWORD ? (testHash ??= hashPassword(TEST_PASSWORD)) : hashPassword(password);

/**
 * A complete account (username and password set). loginAs/apiAs sign in through the fake Google
 * with this email, which links the account. `username: null` leaves the username unset, as for
 * a staff invite; `password: null` leaves the password unset, as for an account from before
 * passwords existed.
 */
export async function createUser(input: {
  email: string;
  role?: UserRole;
  fullName?: string;
  municipalityId?: string;
  username?: string | null;
  /** The Arabic username (none by default). */
  usernameAr?: string;
  district?: string;
  password?: string | null;
}) {
  const { username = usernameFor(input.email), password = TEST_PASSWORD, ...rest } = input;
  const user = await UserModel.create({
    fullName: "Test Resident",
    role: "resident",
    ...rest,
    ...(username !== null && { username }),
    ...(password !== null && { passwordHash: await hashFor(password), passwordSetAt: new Date() }),
  });
  return { id: user._id.toString(), email: user.email, name: user.fullName };
}

const CREW = { id: "m-beirut", name: "Beirut Municipality" };
const MODERATOR = { id: "moderator", name: "Admin User" };

/** Inserts a report directly in any state. `evidence` also stores an after-repair photo. */
export async function createReport(
  input: {
    status?: ReportStatus;
    category?: ReportCategory;
    title?: string;
    city?: string;
    reporter?: { id: string; name: string };
    evidence?: ReportEvidence["status"];
    assigned?: boolean;
    photo?: boolean;
    submittedAt?: string;
  } = {},
) {
  const status = input.status ?? "pending";
  const code = await nextReportCode();
  const submittedAt = new Date(input.submittedAt ?? "2026-11-20T09:00:00+02:00");
  const assigned = input.assigned ?? (status === "in_progress" || status === "resolved" || !!input.evidence);

  const report = await ReportModel.create({
    code,
    status,
    submittedAt,
    category: input.category ?? "pothole",
    title: input.title ?? `Test report ${code}`,
    description: "A description that is long enough to be valid.",
    address: `Main Street, ${input.city ?? "Beirut"}`,
    city: input.city ?? "Beirut",
    latitude: 33.8938,
    longitude: 35.5018,
    reporter: input.reporter ?? { id: "someone-else", name: "Private Person" },
    photoFileId: input.photo ? await savePhoto(jpeg(), "image/jpeg") : undefined,
    history: [historyEntry("submitted", "pending", { at: submittedAt })],
    assignment: assigned ? { municipalityId: CREW.id, at: submittedAt, by: MODERATOR } : undefined,
    rejection:
      status === "rejected"
        ? { reason: "Duplicate report", message: "Already reported.", at: submittedAt, by: MODERATOR }
        : undefined,
    evidence: input.evidence
      ? {
          status: input.evidence,
          photoFileId: await savePhoto(jpeg(), "image/jpeg"),
          comment: "Repaired this morning.",
          submittedAt: new Date("2026-11-26T08:30:00+02:00"),
          submittedBy: CREW,
          decision:
            input.evidence === "pending"
              ? undefined
              : { reason: input.evidence === "rejected" ? "Repair looks incomplete" : undefined, at: new Date(), by: MODERATOR },
        }
      : undefined,
  });
  return report.toObject();
}
