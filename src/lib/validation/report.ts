import { z } from "zod";
import type { LocationValue } from "@/types";

export const reportSchema = z.object({
  category: z.string().min(1, "Choose a category"),
  photo: z.custom<File | null>((v) => typeof File !== "undefined" && v instanceof File, "Add at least one photo of the issue."),
  description: z
    .string().trim()
    .min(20, "Please write at least 20 characters so the crew can find it.")
    .max(500, "Keep it under 500 characters."),
  location: z.custom<LocationValue | null>(
    (v) => typeof v === "object" && v !== null && typeof (v as LocationValue).lat === "number",
    "Select and confirm the location on the map.",
  ),
});
export type ReportValues = z.infer<typeof reportSchema>;
