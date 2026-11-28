import { z } from "zod";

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
