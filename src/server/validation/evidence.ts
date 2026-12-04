/** TB-81: municipality evidence uses the existing photo/comment form contract. */
import { z } from "zod";
import { HttpError } from "../http";

export const repairEvidenceBody = z.object({
  comment: z.string({ invalid_type_error: "The comment must be text." })
    .trim().max(300, "Keep the comment under 300 characters.").default(""),
}).strict();

export type RepairEvidenceInput = z.infer<typeof repairEvidenceBody>;

export function readEvidenceFields(form: FormData): RepairEvidenceInput {
  for (const key of form.keys()) {
    if (key !== "photo" && key !== "comment") throw new HttpError(400, "Unexpected evidence field.");
  }
  if (form.getAll("comment").length > 1) throw new HttpError(400, "Send the comment only once.");
  return repairEvidenceBody.parse({ comment: form.has("comment") ? form.get("comment") : undefined });
}
