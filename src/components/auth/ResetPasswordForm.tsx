"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Lock } from "lucide-react";
import { Button, ErrorMessage, Input, Notice } from "@/components/ui";
import { resetPassword } from "@/lib/api/auth";
import { resetPasswordSchema, type ResetPasswordValues } from "@/lib/validation/auth";
import { PasswordStrength } from "./PasswordStrength";

/** The page the emailed reset link opens. Same layout and password rules as sign-up. */
export function ResetPasswordForm({ token }: { token: string | null }) {
  const [done, setDone] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const { register, handleSubmit, watch, formState: { errors, isSubmitting } } = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema), defaultValues: { password: "", confirmPassword: "" },
  });
  const password = watch("password");

  async function onSubmit(values: ResetPasswordValues) {
    if (!token) return;
    setServerError(null);
    try { await resetPassword(token, values.password); setDone(true); }
    catch (e) { setServerError(e instanceof Error ? e.message : "Please try again."); }
  }

  return (
    <div>
      <h1 className="text-h1">Choose a new password</h1>
      <p className="mt-2 text-body font-normal text-muted">You'll be signed out everywhere, then you can log in with the new password.</p>

      {!token ? (
        <ErrorMessage className="mt-6" title="This reset link is incomplete." message="Open the link from the email again, or ask for a new one." />
      ) : done ? (
        <div className="mt-6 space-y-5">
          <Notice title="Your password was changed" message="Log in with your new password." />
          <Link href="/login" className="inline-flex font-semibold text-link hover:underline">Go to login</Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-6 space-y-5">
          {serverError && <ErrorMessage title="We couldn't change your password." message={serverError} />}
          <div>
            <Input
              label="New password" type="password" icon={Lock} placeholder="At least 8 characters" autoComplete="new-password"
              hint="Use 8+ characters with at least one number."
              error={errors.password?.message} {...register("password")}
            />
            <PasswordStrength password={password} />
          </div>
          <Input
            label="Confirm new password" type="password" icon={Lock} placeholder="Re-enter your password" autoComplete="new-password"
            error={errors.confirmPassword?.message} {...register("confirmPassword")}
          />
          <Button type="submit" variant="secondary" size="lg" fullWidth loading={isSubmitting}>{isSubmitting ? "Saving…" : "Save new password"}</Button>
        </form>
      )}

      <p className="mt-6 text-center text-sm font-normal text-muted">
        <Link href="/forgot-password" className="inline-flex items-center gap-1.5 font-semibold text-link hover:underline"><ArrowLeft className="size-4" aria-hidden /> Ask for a new link</Link>
      </p>
    </div>
  );
}
