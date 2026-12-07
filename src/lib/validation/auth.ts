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

const PASSWORD_RULE = "Use at least 8 characters, with a letter and a number";

/** A new password: 8-128 characters, at least one letter and one digit. */
export const passwordField = z
  .string({ error: "Choose a password" })
  .min(8, PASSWORD_RULE)
  .max(128, "Keep the password under 128 characters")
  .refine((v) => /\p{L}/u.test(v) && /\d/.test(v), PASSWORD_RULE);

const sameAsPassword = <T extends { password: string; confirmPassword: string }>(v: T) => v.password === v.confirmPassword;
const MISMATCH = { message: "The passwords don't match", path: ["confirmPassword"] };

/** Change password (signed in; Google sign-in is how someone who forgot it gets back in). */
export const passwordChangeSchema = z
  .object({ password: passwordField, confirmPassword: z.string({ error: "Repeat the password" }) })
  .refine(sameAsPassword, MISMATCH);
export type PasswordChangeValues = z.input<typeof passwordChangeSchema>;

/** The username + password form on the login pages. */
export const passwordSignInSchema = z.object({
  identifier: z.string({ error: "Enter your username or email" }).trim().toLowerCase().min(1, "Enter your username or email").max(254),
  password: z.string({ error: "Enter your password" }).min(1, "Enter your password").max(128),
});
export type PasswordSignInValues = z.input<typeof passwordSignInSchema>;

/**
 * The "choose your username and password" step: after the first Google sign-in, and once for
 * every account made before passwords existed.
 */
export const welcomeSchema = z.object({
  username: usernameField,
  usernameAr: usernameArField,
  // "" is the form's "Choose your district" option: not chosen.
  district: z
    .union([z.enum(DISTRICTS as [string, ...string[]], { error: "Choose a district from the list" }), z.literal("")])
    .optional()
    .transform((v) => v || undefined),
  terms: z.boolean(),
  password: passwordField,
  confirmPassword: z.string({ error: "Repeat the password" }),
}).refine(sameAsPassword, MISMATCH);
export type WelcomeValues = z.input<typeof welcomeSchema>;
