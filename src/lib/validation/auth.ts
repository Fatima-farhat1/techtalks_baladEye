import { z } from "zod";
import { MUNICIPALITIES } from "@/server/domain/municipalities";

/** Districts a resident may pick: the cities municipalities cover (all have Arabic names). */
export const DISTRICTS = MUNICIPALITIES.flatMap((m) => m.cities);

/** Handles nobody may take: they could pass for the site or its staff. */
const RESERVED = new Set([
  "admin", "administrator", "baladeye", "moderator", "mod", "staff", "support", "help", "municipality",
  "root", "system", "official", "team", "null", "undefined", "me", "api", "login", "welcome",
  "مشرف", "ادارة", "إدارة", "بلدية", "البلدية", "دعم", "مساعدة", "مسؤول", "نظام", "رسمي", "فريق",
]);
/** Words no username may contain, in English or Arabic. */
const RESERVED_PARTS = ["baladeye", "admin", "عين_البلد", "عينالبلد", "مشرف", "ادارة", "إدارة"];
const available = (v: string) => !RESERVED.has(v) && !RESERVED_PARTS.some((part) => v.includes(part));

const ENGLISH_LETTERS = "Use 3 to 20 English letters, numbers or _";
const ARABIC_LETTERS = "Use 3 to 20 Arabic letters, numbers or _";

/** The English username: 3-20 letters a-z, digits or _, stored lowercase. Shown in English. */
export const usernameField = z
  .string({ error: "Choose a username" })
  .trim()
  .toLowerCase()
  .min(3, ENGLISH_LETTERS)
  .max(20, ENGLISH_LETTERS)
  .regex(/^[a-z0-9_]+$/, ENGLISH_LETTERS)
  .refine(available, "This username is not available");

/**
 * The Arabic username, shown when Arabic is chosen: 3-20 Arabic letters, digits or _. No
 * diacritics or tatweel, and presentation forms and Arabic digits are normalized (٢ is stored as
 * 2), so two usernames can't differ only in ways nobody can see.
 */
export const usernameArField = z
  .string({ error: "Choose an Arabic username" })
  .trim()
  .overwrite((v) =>
    v
      .normalize("NFKC")
      .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
      .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0)),
  )
  .min(1, "Choose an Arabic username")
  .refine((v) => v.length >= 3 && v.length <= 20 && /^[ء-غف-ي0-9_]+$/.test(v), ARABIC_LETTERS)
  .refine(available, "This username is not available");

/** The "choose your username" step after the first Google sign-in. */
export const welcomeSchema = z.object({
  username: usernameField,
  usernameAr: usernameArField,
  // "" is the form's "Choose your district" option: not chosen.
  district: z
    .union([z.enum(DISTRICTS as [string, ...string[]], { error: "Choose a district from the list" }), z.literal("")])
    .optional()
    .transform((v) => v || undefined),
  terms: z.boolean(),
});
export type WelcomeValues = z.input<typeof welcomeSchema>;
