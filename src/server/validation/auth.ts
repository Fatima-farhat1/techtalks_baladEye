/** Server rules for the auth API, built from the same schemas the forms use. */
import { z } from "zod";
import { loginSchema, signupSchema } from "@/lib/validation/auth";

const form = signupSchema.shape;
const email = form.email.pipe(z.string().max(254, "Email is too long")).transform((v) => v.toLowerCase());

export const registerBody = z.object({
  fullName: form.fullName.pipe(z.string().max(80, "Name is too long")),
  email,
  password: form.password.pipe(z.string().max(200, "Password is too long")),
});

export const loginBody = z.object({
  email,
  password: loginSchema.shape.password.pipe(z.string().max(200, "Password is too long")),
  remember: z.boolean().default(false),
});

export const forgotPasswordBody = z.object({ email });

export const resetPasswordBody = z.object({
  token: z.string({ error: "This reset link is invalid or has expired. Ask for a new one." }).min(20).max(200),
  password: form.password.pipe(z.string().max(200, "Password is too long")),
});
