import { z } from "zod";

/** Shared by the forms and the server, which accepts only these values. */
export const CONTACT_TOPICS = ["General question", "Technical problem or bug", "Feedback or suggestion", "Partnership", "Other"];

export const MISUSE_TYPES = [
  "A report is a duplicate or spam",
  "A report has a fake or wrong location",
  "A photo shows faces, licence plates or private information",
  "Abusive or offensive content",
  "Someone is misusing an account",
  "Other",
];

/** Reasons for flagging one public report ("Report this" button; misuse reports with a report ID). */
export const FLAG_REASONS = [
  "Duplicate or spam",
  "Wrong or fake location",
  "Photo shows faces, licence plates or private information",
  "Abusive or offensive content",
  "Already fixed",
  "Other",
];

export const flagSchema = z.object({
  reason: z.string().min(1, "Choose a reason"),
  details: z.string().trim().max(500, "Keep it under 500 characters"),
});
export type FlagValues = z.infer<typeof flagSchema>;

const email = z.string().trim().min(1, "Enter your email address").email("Enter a valid email address, e.g. name@example.com");

export const contactSchema = z.object({
  name: z.string().trim().min(2, "Enter your name"),
  email,
  topic: z.string().min(1, "Choose a topic"),
  message: z.string().trim().min(10, "Please write at least 10 characters").max(1000, "Keep it under 1000 characters"),
});
export type ContactValues = z.infer<typeof contactSchema>;

export const misuseSchema = z.object({
  type: z.string().min(1, "Choose what you are reporting"),
  reportCode: z.string().trim().max(20, "Report ID is too long").optional(),
  description: z.string().trim().min(20, "Please write at least 20 characters so we can review it").max(1000, "Keep it under 1000 characters"),
  email: z.string().trim().email("Enter a valid email address").optional().or(z.literal("")),
});
export type MisuseValues = z.infer<typeof misuseSchema>;
