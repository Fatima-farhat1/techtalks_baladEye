/** Server rules for the contact and misuse forms and for flags, built on the forms' schemas. */
import { z } from "zod";
import { CONTACT_TOPICS, contactSchema, FLAG_REASONS, flagSchema, MISUSE_TYPES, misuseSchema } from "@/lib/validation/support";

export const contactBody = contactSchema.extend({
  name: contactSchema.shape.name.pipe(z.string().max(80, "Name is too long")),
  email: contactSchema.shape.email.pipe(z.string().max(254, "Email is too long")),
  topic: z.enum(CONTACT_TOPICS as [string, ...string[]], { error: "Choose a topic" }),
});

export const misuseBody = misuseSchema.extend({
  type: z.enum(MISUSE_TYPES as [string, ...string[]], { error: "Choose what you are reporting" }),
});

export const flagBody = flagSchema.extend({
  reason: z.enum(FLAG_REASONS as [string, ...string[]], { error: "Choose a reason" }),
  details: flagSchema.shape.details.default(""),
});
