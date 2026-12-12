"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AtSign, Lock, MapPin } from "lucide-react";
import { Button, Checkbox, ErrorMessage, Input, Select } from "@/components/ui";
import { saveWelcome } from "@/features/auth/actions";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { T, Trans } from "@/lib/i18n/T";
import { DISTRICTS, welcomeSchema, type WelcomeValues } from "@/lib/validation/auth";

interface Props {
  /** Google's name for them, shown so they know which account they used. */
  name: string;
  email: string;
  /** Residents choose a district and accept the terms; staff only choose a username. */
  resident: boolean;
  /** Residents who accepted the terms before (older accounts) aren't asked again. */
  askTerms: boolean;
  suggestion: string;
  /** The Arabic username an older account already has. */
  suggestionAr?: string;
  /** An account from before passwords: it keeps (or changes) its username and sets a password. */
  returning?: boolean;
  next?: string | null;
}

/**
 * After the first Google sign-in, and once for accounts from before passwords: a username and a
 * password (and, for residents, district and terms).
 */
export function WelcomeForm({ name, email, resident, askTerms, suggestion, suggestionAr = "", returning = false, next }: Props) {
  const { t } = useLanguage();
  const router = useRouter();
  const [banner, setBanner] = useState<string | null>(null);
  const {
    register, handleSubmit, setError,
    formState: { errors, isSubmitting },
  } = useForm<WelcomeValues>({
    resolver: zodResolver(welcomeSchema.refine((v) => !askTerms || v.terms, { message: "Please accept to continue", path: ["terms"] })),
    defaultValues: { username: suggestion, usernameAr: suggestionAr, district: undefined, terms: false, password: "", confirmPassword: "" },
  });

  async function onSubmit(values: WelcomeValues) {
    setBanner(null);
    const result = await saveWelcome({ ...values, district: values.district || undefined }, next ?? undefined);
    if (result.ok) {
      router.replace(result.to);
      router.refresh();
      return;
    }
    if (result.field) setError(result.field, { message: result.error });
    else setBanner(result.error);
  }

  return (
    <div>
      <h1 className="text-h1"><T>{"Choose your username and password"}</T></h1>
      <p className="mt-2 text-body font-normal text-muted">
        <Trans text="Signed in with Google as {account}." parts={{ account: <span className="font-semibold text-ink">{name ? `${name} (${email})` : email}</span> }} />
      </p>
      <p className="mt-2 text-small font-normal text-muted">
        {returning
          ? <T>{"BaladEye now has passwords. Keep or change your username and set a password once to keep using your account. You can still sign in with Google."}</T>
          : <T>{"Next time, sign in with your username or email and this password, or with Google."}</T>}
      </p>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-6 space-y-5">
        {banner && <ErrorMessage title={banner} />}
        <p className="text-small font-normal text-muted">
          <T>{"Choose a username in English, Arabic or both. One is enough; with both, the Arabic one is shown when the site is in Arabic."}</T>
        </p>
        <Input
          label={t("English username")} icon={AtSign} autoComplete="username" maxLength={20} dir="ltr"
          hint={t("3 to 20 English letters, numbers or _. Others see it instead of your name.")}
          error={errors.username?.message} {...register("username")}
        />
        <Input
          label={t("Arabic username")} icon={AtSign} autoComplete="off" maxLength={20} dir="rtl" lang="ar"
          hint={t("3 to 20 Arabic letters, numbers or _.")}
          error={errors.usernameAr?.message} {...register("usernameAr")}
        />
        <Input
          label={t("Password")} icon={Lock} type="password" autoComplete="new-password"
          hint={t("At least 8 characters, with a letter and a number.")}
          error={errors.password?.message} {...register("password")}
        />
        <Input
          label={t("Confirm password")} icon={Lock} type="password" autoComplete="new-password"
          error={errors.confirmPassword?.message} {...register("confirmPassword")}
        />
        {resident && (
          <Select label={t("District (optional)")} icon={MapPin} error={errors.district?.message} {...register("district")}>
            <option value="">{t("Choose your district")}</option>
            {DISTRICTS.map((d) => <option key={d} value={d}>{t(d)}</option>)}
          </Select>
        )}
        {askTerms && (
          <Checkbox
            error={errors.terms?.message}
            label={<Trans text="I agree to the {guidelines} and {privacy}" parts={{ guidelines: <Link href="/guidelines" className="text-link hover:underline">{t("Community guidelines")}</Link>, privacy: <Link href="/privacy" className="text-link hover:underline">{t("Privacy Policy")}</Link> }} />}
            {...register("terms")}
          />
        )}
        <Button type="submit" variant="secondary" size="lg" fullWidth loading={isSubmitting}>
          {isSubmitting ? t("Saving…") : t("Continue")}
        </Button>
      </form>
    </div>
  );
}
