import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { GoogleSignInButton } from "@/components/auth/GoogleSignInButton";
import { PasswordSignInForm } from "@/components/auth/PasswordSignInForm";
import { signInError } from "@/components/auth/SignInErrors";
import { ErrorMessage } from "@/components/ui";
import { T } from "@/lib/i18n/T";
import { safeNextPath } from "@/lib/navigation";
import { DemoSignInForm } from "@/components/auth/DemoSignInForm";
import { demoLoginEnabled } from "@/server/auth/demo-login";
import { getSignInState } from "@/server/auth/session";

export const metadata: Metadata = { title: "Login" };

/**
 * Sign in with a username (or email) and password, or with Google. New people sign up with
 * Google, then choose a username and password.
 */
export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const params = await searchParams;
  const next = safeNextPath(params.next);
  // Already signed in (or halfway): carry on instead of offering Google again.
  if ((await getSignInState()).kind !== "none") redirect(next ? `/continue?next=${encodeURIComponent(next)}` : "/continue");
  const error = signInError(params.error);

  return (
    <div>
      <h1 className="text-h1"><T>{"Log in to BaladEye"}</T></h1>
      <p className="mt-2 text-body font-normal text-muted"><T>{"Track your reports and get updates when things change."}</T></p>
      <div className="mt-6 space-y-5">
        {error && <ErrorMessage title={error.title} message={error.message} />}
        <p className="rounded-lg bg-paper px-3.5 py-2.5 text-small font-normal text-muted" data-testid="signup-hint">
          <T>{"New to BaladEye? Sign up with Google below. It only takes a moment: you then choose a username and password, and can sign in either way."}</T>
        </p>
        <PasswordSignInForm next={next} />
        <div className="flex items-center gap-3 text-small font-semibold text-muted" aria-hidden>
          <span className="h-px flex-1 bg-line" /><T>{"or"}</T><span className="h-px flex-1 bg-line" />
        </div>
        <GoogleSignInButton next={next} />
        {demoLoginEnabled() && <DemoSignInForm next={next} />}
        <p className="text-small font-normal text-muted">
          <T>{"We only use your name and email address from Google."}</T>
        </p>
      </div>
    </div>
  );
}
