"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Lock } from "lucide-react";
import { Button, ErrorMessage, Input } from "@/components/ui";
import { changeMyPassword } from "@/features/auth/actions";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { T } from "@/lib/i18n/T";
import { passwordChangeSchema, type PasswordChangeValues } from "@/lib/validation/auth";

/** New password + confirmation. Signed-in users only (the page checks). */
export function ChangePasswordForm({ home }: { home: string }) {
  const { t } = useLanguage();
  const [banner, setBanner] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const {
    register, handleSubmit, setError, reset,
    formState: { errors, isSubmitting },
  } = useForm<PasswordChangeValues>({
    resolver: zodResolver(passwordChangeSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  async function onSubmit(values: PasswordChangeValues) {
    setBanner(null);
    setDone(false);
    const result = await changeMyPassword(values);
    if (result.ok) {
      reset();
      setDone(true);
      return;
    }
    if (result.field) setError(result.field, { message: result.error });
    else setBanner(result.error);
  }

  return (
    <div>
      <h1 className="text-h1"><T>{"Change password"}</T></h1>
      <p className="mt-2 text-body font-normal text-muted">
        <T>{"Forgot your password? Sign in with Google, then set a new one here."}</T>
      </p>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-6 space-y-5">
        {banner && <ErrorMessage title={t(banner)} />}
        {done && (
          <p role="status" className="rounded-lg bg-status-resolved/10 px-3.5 py-2.5 text-sm font-semibold text-status-resolved-text">
            <T>{"Password changed."}</T>
          </p>
        )}
        <Input
          label={t("New password")} icon={Lock} type="password" autoComplete="new-password"
          hint={t("At least 8 characters, with a letter and a number.")}
          error={errors.password?.message} {...register("password")}
        />
        <Input
          label={t("Confirm password")} icon={Lock} type="password" autoComplete="new-password"
          error={errors.confirmPassword?.message} {...register("confirmPassword")}
        />
        <Button type="submit" variant="secondary" size="lg" fullWidth loading={isSubmitting}>
          {isSubmitting ? t("Saving…") : t("Save password")}
        </Button>
        <Link href={home} className="block text-center text-sm font-semibold text-link hover:underline">
          <T>{"Back"}</T>
        </Link>
      </form>
    </div>
  );
}
