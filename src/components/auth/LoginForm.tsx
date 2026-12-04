"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Lock, Mail } from "lucide-react";
import { Button, Checkbox, ErrorMessage, Input } from "@/components/ui";
import { ApiError, login } from "@/lib/api/auth";
import { ROLE_HOME, safeNextPath } from "@/lib/navigation";
import { saveSession } from "@/lib/session";
import { loginSchema, type LoginValues } from "@/lib/validation/auth";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { T } from "@/lib/i18n/T";

interface Banner { title: string; message?: string }

function bannerFor(error: unknown): Banner {
  if (error instanceof ApiError) {
    if (error.status === 401) {
      const n = error.attemptsLeft;
      return {
        title: "Incorrect email or password.",
        message: n != null
          ? `Check your details and try again. ${n} ${n === 1 ? "attempt" : "attempts"} left before a 5-minute lock.`
          : "Check your details and try again.",
      };
    }
    if (error.status === 429) return { title: "Too many attempts.", message: error.message };
    return { title: "We couldn't log you in.", message: error.message };
  }
  return { title: "Something went wrong.", message: "Please try again." };
}

export function LoginForm() {
  const { t } = useLanguage();
  const router = useRouter();
  const [banner, setBanner] = useState<Banner | null>(null);
  const {
    register, handleSubmit, setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "", remember: true },
  });

  async function onSubmit(values: LoginValues) {
    setBanner(null);
    try {
      const { user } = await login(values);
      saveSession(user, values.remember);
      // Back to the page that sent them here (?next=), else their home. A page of another
      // role still redirects them home on the server.
      router.push(safeNextPath(new URLSearchParams(window.location.search).get("next")) ?? ROLE_HOME[user.role]);
    } catch (error) {
      setBanner(bannerFor(error));
      if (error instanceof ApiError && error.status === 401) setError("password", { message: "Incorrect password" });
    }
  }

  return (
    <div>
      <h1 className="text-h1"><T>{"Log in to BaladEye"}</T></h1>
      <p className="mt-2 text-body font-normal text-muted"><T>{"Track your reports and get updates when things change."}</T></p>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-6 space-y-5">
        {banner && <ErrorMessage title={banner.title} message={banner.message} />}
        <Input
          label={t("Email")} type="email" icon={Mail} placeholder={t("you@example.com")}
          autoComplete="email" error={errors.email?.message} {...register("email")}
        />
        <Input
          label={t("Password")} type="password" icon={Lock} placeholder={t("Enter your password")}
          autoComplete="current-password" error={errors.password?.message} {...register("password")}
        />
        <div className="flex items-center justify-between">
          <Checkbox label={t("Keep me logged in")} {...register("remember")} />
          <Link href="/forgot-password" className="text-sm font-semibold text-link hover:underline"><T>{"Forgot password?"}</T></Link>
        </div>
        <Button type="submit" variant="secondary" size="lg" fullWidth loading={isSubmitting}>
          {isSubmitting ? t("Logging in…") : t("Login")}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm font-normal text-muted">
        {t("New to BaladEye?")}{" "}
        <Link href="/signup" className="font-semibold text-link hover:underline"><T>{"Sign Up"}</T></Link>
      </p>
    </div>
  );
}
