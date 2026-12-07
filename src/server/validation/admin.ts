/** Input rules for admin decisions. Used by API routes AND server actions (both are public endpoints). */
import { z } from "zod";
import { EVIDENCE_REJECTION_REASONS, REPORT_REJECTION_REASONS } from "@/features/admin/types";
import { findMunicipality } from "../domain/municipalities";

function rejection<T extends readonly [string, ...string[]]>(reasons: T) {
  return z
    .object({
      reason: z.enum(reasons as unknown as [T[number], ...T[number][]], { error: "Choose a rejection reason." }),
      message: z
        .string({ error: "The message must be text." })
        .trim()
        .max(500, "Keep the message under 500 characters.")
        .default(""),
    })
    .refine((v) => v.reason !== "Other" || v.message.length > 0, {
      message: "Add a message explaining the reason.",
      path: ["message"],
    });
}

export const reportRejection = rejection(REPORT_REJECTION_REASONS);
export type RejectionInput = z.infer<typeof reportRejection>;

export const evidenceRejection = rejection(EVIDENCE_REJECTION_REASONS);
export type EvidenceRejectionInput = z.infer<typeof evidenceRejection>;

const CHOOSE_MUNICIPALITY = "Choose a municipality first.";

export const municipalityId = z
  .string({ error: CHOOSE_MUNICIPALITY })
  .refine((id) => !!findMunicipality(id), CHOOSE_MUNICIPALITY);

export const assignmentBody = z.object({ municipalityId });

export const reportCode = z
  .string({ error: "This report no longer exists." })
  .regex(/^BE-\d+$/, "This report no longer exists.");

export const flagId = z
  .string({ error: "This flag no longer exists." })
  .regex(/^[a-f0-9]{24}$/i, "This flag no longer exists.");

export const messageId = z
  .string({ error: "This message no longer exists." })
  .regex(/^[a-f0-9]{24}$/i, "This message no longer exists.");

export const flagNote = z
  .string({ error: "The note must be text." })
  .trim()
  .max(500, "Keep the note under 500 characters.")
  .default("");

export const flagBody = z.object({ note: flagNote });

export const userId = z.string({ error: "Unknown account." }).regex(/^[a-f0-9]{24}$/, "Unknown account.");

/** Admin console "Staff": an email that may sign in with Google as staff. */
export const staffInvite = z
  .object({
    email: z.string({ error: "Enter an email address" }).trim().toLowerCase().max(254, "Email is too long").email("Enter a valid email address, e.g. name@gmail.com"),
    role: z.enum(["admin", "municipality"], { error: "Choose a role" }),
    municipalityId: z.string().optional(),
  })
  .refine((v) => v.role !== "municipality" || (v.municipalityId && findMunicipality(v.municipalityId)), {
    message: "Choose the municipality",
    path: ["municipalityId"],
  });

/** Admin console "Staff": a new role for someone who is already staff. */
export const staffRoleChange = z
  .object({
    role: z.enum(["admin", "municipality"], { error: "Choose a role" }),
    municipalityId: z.string().optional(),
  })
  .refine((v) => v.role !== "municipality" || (v.municipalityId && findMunicipality(v.municipalityId)), {
    message: "Choose the municipality",
    path: ["municipalityId"],
  });
