"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Lock, User } from "lucide-react";
import { Button, ErrorMessage, Input } from "@/components/ui";
import { signInWithPassword } from "@/features/auth/actions";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { passwordSignInSchema, type PasswordSignInValues } from "@/lib/validation/auth";

/** Sign in with a username (or email) and password. Accounts get a password after Google sign-up. */
export function PasswordSignInForm({ next }: { next?: string | null }) {
  const { t } = useLanguage();
  const router = useRouter();
  const [banner, setBanner] = useState<string | null>(null);
  const {
    register, handleSubmit, resetField,
    formState: { errors, isSubmitting },
  } = useForm<PasswordSignInValues>({
    resolver: zodResolver(passwordSignInSchema),
    defaultValues: { identifier: "", password: "" },
  });

  async function onSubmit(values: PasswordSignInValues) {
    setBanner(null);
    const result = await signInWithPassword(values, next ?? undefined);
    if (result.ok) {
      router.replace(result.to);
      return;
    }
    resetField("password");
    setBanner(result.error);
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4" aria-label={t("Sign in with username and password")}>
      {banner && <ErrorMessage title={t(banner)} />}
      <Input
        label={t("Username or email")} icon={User} autoComplete="username" dir="ltr"
        error={errors.identifier?.message} {...register("identifier")}
      />
      <Input
        label={t("Password")} icon={Lock} type="password" autoComplete="current-password"
        error={errors.password?.message} {...register("password")}
      />
      <Button type="submit" variant="secondary" size="lg" fullWidth loading={isSubmitting}>
        {isSubmitting ? t("Signing in…") : t("Sign in")}
      </Button>
    </form>
  );
}
