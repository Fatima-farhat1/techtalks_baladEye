"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Mail } from "lucide-react";
import { Button, ErrorMessage, Input, Notice } from "@/components/ui";
import { requestPasswordReset } from "@/lib/api/auth";
import { forgotPasswordSchema, type ForgotPasswordValues } from "@/lib/validation/auth";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { T } from "@/lib/i18n/T";

export function ForgotPasswordForm() {
  const { t } = useLanguage();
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
      <h1 className="text-h1"><T>{"Forgot your password?"}</T></h1>
      <p className="mt-2 text-body font-normal text-muted"><T>{"Enter your email and we'll send you a link to reset it."}</T></p>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-6 space-y-5">
        {sent && <Notice title={t("Check your email")} message="If an account exists for that email, a reset link is on its way." />}
        {serverError && <ErrorMessage title={t("We couldn't send the link.")} message={serverError} />}
        <Input label={t("Email")} type="email" icon={Mail} placeholder={t("you@example.com")} autoComplete="email" error={errors.email?.message} {...register("email")} />
        <Button type="submit" variant="secondary" size="lg" fullWidth loading={isSubmitting}>{isSubmitting ? t("Sending…") : t("Send reset link")}</Button>
      </form>

      <p className="mt-6 text-center text-sm font-normal text-muted">
        <Link href="/login" className="inline-flex items-center gap-1.5 font-semibold text-link hover:underline"><ArrowLeft className="size-4" aria-hidden /> <T>{"Back to login"}</T></Link>
      </p>
    </div>
  );
}
