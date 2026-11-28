import { z } from "zod";

export const evidenceSchema = z.object({
  photo: z.custom<File | null>((v) => typeof File !== "undefined" && v instanceof File, "Add an after-repair photo."),
  comment: z.string().trim().max(300, "Keep the comment under 300 characters.").optional(),
});
export type EvidenceValues = z.infer<typeof evidenceSchema>;
