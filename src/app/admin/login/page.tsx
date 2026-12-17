import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/layout/SiteChrome";
import { Icon } from "@/features/reports/components/Icon";
import { getAdminSession } from "@/features/admin/auth";
import { GoogleSignInButton } from "@/components/auth/GoogleSignInButton";
import { PasswordSignInForm } from "@/components/auth/PasswordSignInForm";
import { signInError } from "@/components/auth/SignInErrors";
import { ErrorMessage } from "@/components/ui";
import { T } from "@/lib/i18n/T";

export const metadata: Metadata = { title: "Admin login | BaladEye" };

export default async function AdminLoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (await getAdminSession()) redirect("/admin");
  const error = signInError((await searchParams).error);
  return (
    <div className="grid grid-cols-1 min-h-screen bg-[color:var(--surface)] lg:grid-cols-2">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-[color:var(--ink)] p-12 text-white lg:flex">
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-[.12]"
          style={{
            backgroundImage:
              "repeating-linear-gradient(100deg, transparent 0 70px, #fff 70px 72px), repeating-linear-gradient(12deg, transparent 0 90px, #fff 90px 92px)",
          }}
        />
        <div className="relative">
          <Logo onDark />
        </div>
        <div className="relative max-w-[26em]">
          <p className="mb-3 text-[12px] font-bold uppercase tracking-[.1em] text-white/60"><T>{"Admin console"}</T></p>
          <p className="text-[32px] font-semibold leading-[1.25]">
            <T>{"Review reports, assign them to municipalities and verify repairs."}</T>
          </p>
          <p className="mt-4 text-[15px] text-white/70">
            <T>{"Only moderators can sign in here. Residents log in from the public site."}</T>
          </p>
        </div>
      </aside>

      <main className="flex flex-col px-6 py-6 sm:px-12">
        <Link href="/" className="inline-flex w-fit items-center gap-2 text-[14px] text-[color:var(--muted)] hover:text-[color:var(--ink)]">
          <Icon name="back" size={15} />
          <T>{"Back to Home"}</T>
        </Link>
        <div className="m-auto w-full max-w-[420px] py-10">
          <h1 className="text-[30px] font-bold tracking-[-.01em]"><T>{"Admin login"}</T></h1>
          <p className="mt-1.5 text-[15.5px] text-[color:var(--muted)]"><T>{"Sign in to the BaladEye moderation console."}</T></p>
          <div className="mt-7 grid grid-cols-1 gap-5">
            {error && <ErrorMessage title={error.title} message={error.message} />}
            <PasswordSignInForm next="/admin" />
            <div className="flex items-center gap-3 text-[13px] font-semibold text-[color:var(--muted)]" aria-hidden>
              <span className="h-px flex-1 bg-[color:var(--line)]" /><T>{"or"}</T><span className="h-px flex-1 bg-[color:var(--line)]" />
            </div>
            <GoogleSignInButton next="/admin" />
            <p className="text-[14px] text-[color:var(--muted)]"><T>{"First time here? Continue with the Google account an admin added as staff, then choose a username and password."}</T></p>
          </div>
        </div>
      </main>
    </div>
  );
}
