"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Mail } from "lucide-react";
import { Button, ErrorMessage, Input, Notice } from "@/components/ui";
import { requestPasswordReset } from "@/lib/api/auth";
import { forgotPasswordSchema, type ForgotPasswordValues } from "@/lib/validation/auth";

export function ForgotPasswordForm() {
  const [sent, setSent] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<ForgotPasswordValues>({
    resolver: zodResolver(forgotPasswordSchema), defaultValues: { email: "" },
  });

  async function onSubmit({ email }: ForgotPasswordValues) {
    setServerError(null);
    try { await requestPasswordReset(email); setSent(true); }
    catch (e) { setServerError(e instanceof Error ? e.message : "Please try again."); }
  }

  return (
    <div>
      <h1 className="text-h1">Forgot your password?</h1>
      <p className="mt-2 text-body font-normal text-muted">Enter your email and we'll send you a link to reset it.</p>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-6 space-y-5">
        {sent && <Notice title="Check your email" message="If an account exists for that email, a reset link is on its way." />}
        {serverError && <ErrorMessage title="We couldn't send the link." message={serverError} />}
        <Input label="Email" type="email" icon={Mail} placeholder="you@example.com" autoComplete="email" error={errors.email?.message} {...register("email")} />
        <Button type="submit" variant="secondary" size="lg" fullWidth loading={isSubmitting}>{isSubmitting ? "Sending…" : "Send reset link"}</Button>
      </form>

      <p className="mt-6 text-center text-sm font-normal text-muted">
        <Link href="/login" className="inline-flex items-center gap-1.5 font-semibold text-link hover:underline"><ArrowLeft className="size-4" aria-hidden /> Back to login</Link>
      </p>
    </div>
  );
}
