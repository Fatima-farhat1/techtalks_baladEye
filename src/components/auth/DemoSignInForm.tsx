"use client";

import { signInDemo } from "@/features/auth/actions";
import { useLanguage } from "@/lib/i18n/LanguageProvider";

/** DEMO ONLY (DEMO_LOGIN=1): username + password, for forwarded ports where Google cannot call back. */
export function DemoSignInForm({ next }: { next?: string | null }) {
  const { t } = useLanguage();
  const field = "h-11 w-full rounded-lg border border-line px-3 text-body";
  return (
    <form action={signInDemo} className="space-y-3 rounded-lg border border-line p-4" data-testid="demo-login">
      <p className="text-small font-semibold text-ink">{t("Demo sign-in")}</p>
      {next && <input type="hidden" name="next" value={next} />}
      <input name="username" aria-label={t("Demo username")} placeholder={t("Username")} autoComplete="username" required className={field} />
      <input name="password" type="password" aria-label={t("Demo password")} placeholder={t("Password")} autoComplete="current-password" required className={field} />
      <button type="submit" className="h-11 w-full rounded-lg bg-ink px-4 text-body font-semibold text-white">{t("Sign in")}</button>
    </form>
  );
}
