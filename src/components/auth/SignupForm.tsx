"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Lock, Mail, User } from "lucide-react";
import { Button, Checkbox, ErrorMessage, Input } from "@/components/ui";
import { ApiError, register as registerUser } from "@/lib/api/auth";
import { ROLE_HOME } from "@/lib/navigation";
import { saveSession } from "@/lib/session";
import { signupSchema, type SignupValues } from "@/lib/validation/auth";
import { PasswordStrength } from "./PasswordStrength";

export function SignupForm() {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register, handleSubmit, setError, watch,
    formState: { errors, isSubmitting, isSubmitted },
  } = useForm<SignupValues>({
    resolver: zodResolver(signupSchema),
    defaultValues: { fullName: "", email: "", password: "", confirmPassword: "", terms: false },
  });

  const errorCount = Object.keys(errors).length;
  const password = watch("password");

  async function onSubmit(values: SignupValues) {
    setServerError(null);
    try {
      const { user } = await registerUser(values);
      saveSession(user, true);
      router.push(ROLE_HOME[user.role]);
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        setError("email", { message: error.message });
      } else {
        setServerError(error instanceof ApiError ? error.message : "Please try again.");
      }
    }
  }

  return (
    <div>
      <h1 className="text-h1">Create your account</h1>
      <p className="mt-2 text-body font-normal text-muted">Free for every resident. We never show your email publicly.</p>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-6 space-y-5">
        {isSubmitted && errorCount > 0 && (
          <ErrorMessage title={`Please fix the ${errorCount} highlighted ${errorCount === 1 ? "field" : "fields"} to create your account.`} />
        )}
        {serverError && <ErrorMessage title="We couldn't create your account." message={serverError} />}

        <Input
          label="Full Name" icon={User} placeholder="e.g. Rana Haddad" autoComplete="name"
          error={errors.fullName?.message} {...register("fullName")}
        />
        <Input
          label="Email" type="email" icon={Mail} placeholder="you@example.com" autoComplete="email"
          error={errors.email?.message} {...register("email")}
        />
        <div>
          <Input
            label="Password" type="password" icon={Lock} placeholder="At least 8 characters" autoComplete="new-password"
            hint="Use 8+ characters with at least one number."
            error={errors.password?.message} {...register("password")}
          />
          <PasswordStrength password={password} />
        </div>
        <Input
          label="Confirm Password" type="password" icon={Lock} placeholder="Re-enter your password" autoComplete="new-password"
          error={errors.confirmPassword?.message} {...register("confirmPassword")}
        />
        <Checkbox
          error={errors.terms?.message}
          label={<>I agree to the <Link href="/guidelines" className="text-link hover:underline">Community guidelines</Link> and <Link href="/privacy" className="text-link hover:underline">Privacy Policy</Link></>}
          {...register("terms")}
        />
        <Button type="submit" variant="secondary" size="lg" fullWidth loading={isSubmitting}>
          {isSubmitting ? "Creating account…" : "Create Account"}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm font-normal text-muted">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-link hover:underline">Login</Link>
      </p>
    </div>
  );
}
