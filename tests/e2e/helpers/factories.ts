import type { ReportCategory, ReportStatus } from "@/features/reports/types";
import { hashPassword } from "@/server/auth/password";
import { nextReportCode } from "@/server/domain/codes";
import { historyEntry } from "@/server/domain/history";
import { ReportModel, type ReportEvidence } from "@/server/models/report";
import { UserModel, type UserRole } from "@/server/models/user";
import { savePhoto } from "@/server/storage/photos";
import { jpeg } from "./files";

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
