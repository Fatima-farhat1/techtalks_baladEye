import { z } from "zod";

const email = z
  .string()
  .trim()
  .min(1, "Enter your email address")
  .email("Enter a valid email address, e.g. name@example.com");

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password"),
  remember: z.boolean(),
});
export type LoginValues = z.infer<typeof loginSchema>;

export const signupSchema = z
  .object({
    fullName: z.string().trim().min(2, "Enter your full name"),
    email,
    password: z
      .string()
      .min(8, "Use at least 8 characters with one number and one letter")
      .regex(/[A-Za-z]/, "Use at least 8 characters with one number and one letter")
      .regex(/\d/, "Use at least 8 characters with one number and one letter"),
    confirmPassword: z.string().min(1, "Re-enter your password"),
    terms: z.boolean().refine((v) => v, "Please accept to continue"),
  })
  .refine((v) => v.password === v.confirmPassword, {
    message: "Passwords don't match",
    path: ["confirmPassword"],
  });
export type SignupValues = z.infer<typeof signupSchema>;

/** 0 = empty, 1 = Weak … 4 = Strong */
export function getPasswordStrength(password: string): { score: 0 | 1 | 2 | 3 | 4; label: string } {
  if (!password) return { score: 0, label: "" };
  let points = 0;
  if (password.length >= 8) points++;
  if (/[A-Za-z]/.test(password) && /\d/.test(password)) points++;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) points++;
  if (/[^A-Za-z0-9]/.test(password) || password.length >= 12) points++;
  const score = Math.max(1, points) as 1 | 2 | 3 | 4;
  return { score, label: ["Weak", "Fair", "Good", "Strong"][score - 1] };
}

export const forgotPasswordSchema = z.object({ email });

export const resetPasswordSchema = z
  .object({
    password: signupSchema.shape.password,
    confirmPassword: z.string().min(1, "Re-enter your password"),
  })
  .refine((v) => v.password === v.confirmPassword, {
    message: "Passwords don't match",
    path: ["confirmPassword"],
  });
export type ResetPasswordValues = z.infer<typeof resetPasswordSchema>;
export type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>;
