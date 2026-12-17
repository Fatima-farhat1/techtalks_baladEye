"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Icon, type IconName } from "@/features/reports/components/Icon";
import { SITE_LINKS } from "@/features/reports/site-links";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { ROLE_HOME } from "@/lib/navigation";
import { clearSession, fetchCurrentUser, getSession } from "@/lib/session";
import type { User } from "@/types";
import { LanguageSwitch } from "./LanguageSwitch";
import { T } from "@/lib/i18n/T";

/**
 * Shared page chrome, built from the BaladEye UI designs: white header with an
 * orange active underline, navy 3-column footer, and the mobile bottom tab bar.
 * When a (mock) session exists, the header shows Dashboard / Logout instead of
 * one Login / Sign Up button. Text is translated with t() (EN | عربي switch).
 */

function useSessionUser() {
  const [user, setUser] = useState<User | null>(null);
  useEffect(() => {
    // Show the browser copy at once, then confirm it with the server (it may have expired).
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser storage: read after hydration so server and client HTML match
    setUser(getSession());
    let active = true;
    fetchCurrentUser().then((u) => active && setUser(u));
    return () => { active = false; };
  }, []);
  return [user, setUser] as const;
}

export function Logo({ onDark = false }: { onDark?: boolean }) {
  const { t } = useLanguage();
  return (
    <Link
      href={SITE_LINKS.home}
      aria-label={t("BaladEye home")}
      className="flex shrink-0 items-center gap-2.5"
    >
      <svg viewBox="0 0 40 40" width={38} height={38} aria-hidden="true">
        <rect width="40" height="40" rx="10" fill={onDark ? "#fff" : "#12233F"} />
        <path
          d="M20 33s-8.5-7.2-8.5-14a8.5 8.5 0 0 1 17 0c0 6.8-8.5 14-8.5 14z"
          fill="#E0582A"
        />
        <circle cx="20" cy="19" r="3.4" fill="#fff" />
      </svg>
      <span className="flex flex-col leading-none">
        <b className="text-[20px] font-bold tracking-[-.02em]">
          {/* i18n-ignore: the brand name stays as it is */}
          Balad<span className="text-[color:var(--terra)]">Eye</span>
        </b>
        <span
          className={`mt-1 text-[11px] font-medium ${
            onDark ? "text-white/70" : "text-[color:var(--muted)]"
          }`}
        >
          <span lang="ar" className="be-ar">
            عين البلد
          </span>{" "}
          · <T>{"Lebanon"}</T>
        </span>
      </span>
    </Link>
  );
}

const NAV = [
  { label: "Home", href: SITE_LINKS.home },
  { label: "Explore Reports", href: SITE_LINKS.explore },
  { label: "Report an Issue", href: SITE_LINKS.reportIssue },
  { label: "How It Works", href: SITE_LINKS.howItWorks },
];

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

/** The admin console has its own chrome, so the public one is hidden there. */
const inAdmin = (pathname: string) => pathname.startsWith("/admin");

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { t } = useLanguage();
  const [user, setUser] = useSessionUser();
  if (inAdmin(pathname)) return null;

  function logout() {
    clearSession();
    setUser(null);
    router.push("/login");
  }

  return (
    <header className="sticky top-0 z-50 border-b border-[color:var(--line)] bg-[color:var(--surface)]">
      <div className="mx-auto flex h-[72px] w-full max-w-[1280px] items-center gap-8 px-4 sm:px-6">
        <Logo />
        <nav aria-label={t("Main")} className="flex h-full gap-6 max-[860px]:hidden">
          {NAV.map((n) => {
            const on = isActive(pathname, n.href);
            return (
              <Link
                key={n.label}
                href={n.href}
                aria-current={on ? "page" : undefined}
                className={`flex h-full items-center border-b-2 text-[15px] ${
                  on
                    ? "border-[color:var(--terra)] font-semibold text-[color:var(--ink)]"
                    : "border-transparent font-medium text-[color:var(--ink)] hover:text-[color:var(--ink)]"
                }`}
              >
                {t(n.label)}
              </Link>
            );
          })}
        </nav>
        <div className="ml-auto flex items-center gap-5 max-[860px]:hidden">
          <span className="flex items-center gap-2 text-[14px]">
            <Icon name="globe" size={16} className="text-[color:var(--muted)]" />
            <LanguageSwitch />
          </span>
          {user ? (
            <>
              <Link
                href={ROLE_HOME[user.role]}
                className="rounded-[var(--r-sm)] bg-[color:var(--brand)] px-5 py-2.5 text-[15px] font-semibold text-[color:var(--on-brand)] hover:bg-[#1c3358]"
              >
                {t("Dashboard")}
              </Link>
              <button
                type="button"
                onClick={logout}
                className="px-1 text-[15px] font-semibold hover:text-[color:var(--terra-ink)]"
              >
                {t("Logout")}
              </button>
            </>
          ) : (
            <>
              {/* Sign-in and sign-up are the same page: one button. */}
              <Link
                href={SITE_LINKS.login}
                className="rounded-[var(--r-sm)] border border-[color:var(--line)] bg-[color:var(--surface)] px-5 py-2.5 text-[15px] font-semibold hover:border-[color:var(--ink)]"
              >
                {t("Login / Sign Up")}
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

function FooterCol({
  title,
  items,
}: {
  title: string;
  items: { label: string; href: string }[];
}) {
  const { t } = useLanguage();
  return (
    <div>
      <h4 className="mb-3.5 text-[13px] font-bold uppercase tracking-[.06em]">
        {t(title)}
      </h4>
      <ul className="m-0 grid list-none gap-2.5 p-0 text-[14.5px]">
        {items.map((i) => (
          <li key={i.label}>
            <Link href={i.href} className="text-white/75 hover:text-white">
              {t(i.label)}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function SiteFooter() {
  const pathname = usePathname();
  const { t } = useLanguage();
  if (inAdmin(pathname)) return null;
  return (
    <footer className="bg-[color:var(--ink)] pb-7 pt-12 text-white">
      <div className="mx-auto w-full max-w-[1280px] px-4 sm:px-6">
        <div className="grid grid-cols-1 gap-9 min-[600px]:grid-cols-2 min-[1020px]:grid-cols-[1.6fr_1fr_1fr_1fr]">
          <div>
            <Logo onDark />
            <p className="mt-4 max-w-[26em] text-[14.5px] leading-relaxed text-white/75">
              {t("A community platform for documenting public infrastructure problems across Lebanon. Built by residents, reviewed by volunteer moderators.")}
            </p>
          </div>
          <FooterCol
            title={t("Platform")}
            items={[
              { label: "Explore Reports", href: SITE_LINKS.explore },
              { label: "Report an Issue", href: SITE_LINKS.reportIssue },
              { label: "How It Works", href: SITE_LINKS.howItWorks },
            ]}
          />
          <FooterCol
            title="BaladEye"
            items={[
              { label: "About", href: SITE_LINKS.about },
              { label: "Contact", href: SITE_LINKS.contact },
              { label: "Privacy Policy", href: SITE_LINKS.privacy },
            ]}
          />
          <FooterCol
            title={t("Help")}
            items={[
              { label: "FAQ", href: SITE_LINKS.faq },
              { label: "Community guidelines", href: SITE_LINKS.guidelines },
              { label: "Report misuse", href: SITE_LINKS.reportMisuse },
            ]}
          />
        </div>
        <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-white/15 pt-5 text-[13px] text-white/70">
          <span>
            {/* i18n-ignore: copyright line */}
            © 2026 BaladEye. {t("Independent civic project, not affiliated with any municipality or ministry.")}
          </span>
          <span className="flex gap-5">
            <Link href={SITE_LINKS.about} className="hover:text-white">
              {t("About")}
            </Link>
            <Link href={SITE_LINKS.contact} className="hover:text-white">
              {t("Contact")}
            </Link>
            <Link href={SITE_LINKS.privacy} className="hover:text-white">
              {t("Privacy Policy")}
            </Link>
          </span>
        </div>
      </div>
    </footer>
  );
}

/** Mobile bottom tab bar (shown at <= 860px). Includes the language switch via the header menu on desktop; here it sits above the bar. */
export function SiteTabBar() {
  const pathname = usePathname();
  const { t } = useLanguage();
  const [user] = useSessionUser();
  if (inAdmin(pathname)) return null;
  const tab = (href: string, icon: IconName, label: string) => {
    const on = isActive(pathname, href);
    return (
      <Link
        href={href}
        aria-current={on ? "page" : undefined}
        className={`flex flex-col items-center gap-0.5 py-1.5 text-[11.5px] font-semibold ${
          on ? "text-[color:var(--ink)]" : "text-[color:var(--muted)]"
        }`}
      >
        <Icon name={icon} size={22} />
        {t(label)}
      </Link>
    );
  };
  return (
    <>
    <div aria-hidden="true" className="hidden h-[calc(72px+env(safe-area-inset-bottom,0px))] max-[860px]:block" />
    <nav
      aria-label={t("Mobile")}
      className="fixed inset-x-0 bottom-0 z-[55] hidden grid-cols-5 border-t border-[color:var(--line)] bg-[color:var(--surface)] px-1.5 pt-1.5 pb-[calc(6px+env(safe-area-inset-bottom,0px))] max-[860px]:grid"
    >
      {tab(SITE_LINKS.home, "home", "Home")}
      {tab(SITE_LINKS.explore, "map", "Explore")}
      <Link
        href={SITE_LINKS.reportIssue}
        aria-label={t("Report an issue")}
        className="flex flex-col items-center gap-0.5 py-1.5 text-[11.5px] font-semibold text-[color:var(--muted)]"
      >
        <span className="-mt-[18px] grid size-11 place-items-center rounded-full bg-[color:var(--terra)] text-white shadow-[0_4px_12px_rgba(224,88,42,.4)]">
          <Icon name="plus" size={22} />
        </span>
        {t("Report")}
      </Link>
      {user ? tab(ROLE_HOME[user.role], "user", "Account") : tab(SITE_LINKS.login, "user", "Login")}
      <div className="flex items-center justify-center">
        <LanguageSwitch className="flex-col gap-0.5 text-[12px] [&>span]:hidden" />
      </div>
    </nav>
    </>
  );
}
