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

const USERNAME_RULE = "Use 3 to 20 English or Arabic letters, numbers or _ (not both)";

/**
 * How a username is compared and stored: trimmed, lowercase, and for Arabic no presentation
 * forms and Arabic digits written 0-9 (٢ is stored as 2), so two usernames can't differ only in
 * ways nobody can see. Also used for the username typed on the sign-in form.
 */
export const normalizeUsername = (value: string) =>
  value
    .trim()
    .normalize("NFKC")
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .toLowerCase();

const ENGLISH = /^[a-z0-9_]+$/;
/** Arabic letters only: no diacritics or tatweel. */
const ARABIC = /^[ء-غف-ي0-9_]+$/;

/**
 * The one username, in English OR Arabic (the person chooses): 3-20 letters, digits or _ of one
 * script. Unique across every account, whichever script (services/accounts.ts checks).
 */
export const usernameField = z
  .string({ error: "Choose a username" })
  .overwrite(normalizeUsername)
  .refine((v) => v.length >= 3 && v.length <= 20 && (ENGLISH.test(v) || ARABIC.test(v)), USERNAME_RULE)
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
  identifier: z.string({ error: "Enter your username or email" }).overwrite(normalizeUsername).min(1, "Enter your username or email").max(254),
  password: z.string({ error: "Enter your password" }).min(1, "Enter your password").max(128),
});
export type PasswordSignInValues = z.input<typeof passwordSignInSchema>;

/**
 * The "choose your username and password" step: after the first Google sign-in, and once for
 * every account made before passwords existed.
 */
export const welcomeSchema = z.object({
  username: usernameField,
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
