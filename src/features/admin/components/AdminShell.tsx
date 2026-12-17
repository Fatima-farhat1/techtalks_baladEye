"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { BackButton } from "@/components/ui/BackButton";
import { Icon, type IconName } from "@/features/reports/components/Icon";
import { NotificationsMenu } from "@/components/layout/NotificationsMenu";
import { Logo } from "@/components/layout/SiteChrome";
import { clearSession, fetchCurrentUser } from "@/lib/session";
import { ToastProvider } from "./Toast";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { T, displayName } from "@/lib/i18n/T";
import type { User } from "@/types";

/** What the sidebar shows about the signed-in admin. */
interface AdminUser {
  name: string;
  role: string;
  initials: string;
}

export interface NavCounts {
  awaitingReview: number;
  pendingEvidence: number;
  openFlags: number;
  readyToAssign: number;
  openMessages: number;
}

const NAV: { href: string; label: string; icon: IconName; badge?: keyof NavCounts; exact?: boolean }[] = [
  { href: "/admin", label: "Overview", icon: "grid", exact: true },
  { href: "/admin/reviews", label: "Review Queue", icon: "shield", badge: "awaitingReview" },
  { href: "/admin/assignments", label: "Assignments", icon: "building", badge: "readyToAssign" },
  { href: "/admin/evidence", label: "Completion Requests", icon: "circlecheck", badge: "pendingEvidence" },
  { href: "/admin/flagged", label: "Flagged Reports", icon: "flag", badge: "openFlags" },
  { href: "/admin/messages", label: "Messages", icon: "mail", badge: "openMessages" },
  { href: "/admin/staff", label: "Staff", icon: "user" },
];

/** Admins also use every resident page. */
const RESIDENT_LINKS: { href: string; label: string; icon: IconName }[] = [
  { href: "/report/new", label: "Report an Issue", icon: "camera" },
  { href: "/my-reports", label: "My Reports", icon: "list" },
  { href: "/dashboard", label: "Dashboard", icon: "home" },
];

const TITLES: [string, string][] = [
  ["/admin/reviews", "Review Queue"],
  ["/admin/assignments", "Assignments"],
  ["/admin/evidence", "Completion Requests"],
  ["/admin/flagged", "Flagged Reports"],
  ["/admin/messages", "Messages"],
  ["/admin/staff", "Staff"],
  ["/admin/map", "Map view"],
  ["/admin", "Overview"],
];

/** Admin console frame: navy sidebar (drawer on small screens) + top bar. */
export function AdminShell({
  counts,
  children,
}: {
  counts: NavCounts;
  children: React.ReactNode;
}) {
  const { t, lang } = useLanguage();
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [me, setMe] = useState<User | null>(null);

  // The signed-in user comes from the server (GET /api/auth/me). Not signed in, or not
  // an admin: go to /login. The console layout also checks the role on the server.
  useEffect(() => {
    let active = true;
    fetchCurrentUser().then((u) => {
      if (!active) return;
      if (!u || u.role !== "admin") {
        router.replace("/login");
        return;
      }
      setMe(u);
    });
    return () => { active = false; };
  }, [router]);

  function logout() {
    clearSession();
    router.push("/login");
  }

  // The username in the chosen language (it follows the language switch).
  const name = me ? displayName(me, lang) || me.email || "Admin" : "";
  const session: AdminUser | null = me && {
    name,
    role: "Moderator",
    initials: name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase(),
  };

  if (!session) {
    return (
      <div className="grid min-h-screen place-items-center bg-[color:var(--bg)] text-[14px] text-[color:var(--muted)]">
        <T>{"Checking access…"}</T>
      </div>
    );
  }
  const title = TITLES.find(([p]) => pathname.startsWith(p))?.[1] ?? "Admin";
  const mapActive = pathname.startsWith("/admin/map");

  const sidebar = (
    <div className="flex h-full flex-col bg-[color:var(--ink)] text-white">
      <div className="px-5 pb-2 pt-5">
        <Logo onDark />
        <p className="mt-3 text-[11px] font-bold uppercase tracking-[.1em] text-white/60"><T>{"Admin console"}</T></p>
      </div>
      <nav aria-label={t("Admin")} className="mt-4 flex-1 overflow-y-auto px-3">
        <p className="px-2 pb-1.5 text-[11px] font-bold uppercase tracking-[.08em] text-white/50"><T>{"Moderation"}</T></p>
        <ul className="grid gap-1">
          {NAV.map((n) => {
            const on = n.exact ? pathname === n.href : pathname.startsWith(n.href);
            const badge = n.badge ? counts[n.badge] : 0;
            return (
              <li key={n.href}>
                <Link
                  href={n.href}
                  onClick={() => setOpen(false)}
                  aria-current={on ? "page" : undefined}
                  className={`flex items-center gap-3 rounded-[var(--r-sm)] px-3 py-2.5 text-[14.5px] font-medium ${
                    on ? "bg-white/[0.12] text-white" : "text-white/80 hover:bg-white/[0.08]"
                  }`}
                >
                  <Icon name={n.icon} size={18} />
                  <span className="flex-1">{t(n.label)}</span>
                  {badge > 0 && (
                    <span className="rounded-full bg-[color:var(--terra)] px-2 py-0.5 text-[12px] font-bold">{badge}</span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
        <p className="px-2 pb-1.5 pt-6 text-[11px] font-bold uppercase tracking-[.08em] text-white/50"><T>{"Workspace"}</T></p>
        <Link
          href="/admin/map"
          onClick={() => setOpen(false)}
          aria-current={mapActive ? "page" : undefined}
          className={`flex items-center gap-3 rounded-[var(--r-sm)] px-3 py-2.5 text-[14.5px] font-medium ${
            mapActive ? "bg-white/[0.12] text-white" : "text-white/80 hover:bg-white/[0.08]"
          }`}
        >
          <Icon name="map" size={18} />
          <span className="flex-1"><T>{"Map view"}</T></span>
        </Link>
        <p className="px-2 pb-1.5 pt-6 text-[11px] font-bold uppercase tracking-[.08em] text-white/50"><T>{"Resident"}</T></p>
        <ul className="grid gap-1">
          {RESIDENT_LINKS.map((n) => (
            <li key={n.href}>
              <Link
                href={n.href}
                onClick={() => setOpen(false)}
                className="flex items-center gap-3 rounded-[var(--r-sm)] px-3 py-2.5 text-[14.5px] font-medium text-white/80 hover:bg-white/[0.08]"
              >
                <Icon name={n.icon} size={18} />
                <span className="flex-1">{t(n.label)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <div className="p-3">
        <div className="flex items-center gap-3 rounded-[var(--r-sm)] bg-white/10 p-3">
          <span className="grid size-9 place-items-center rounded-full bg-[color:var(--terra)] text-[13px] font-bold">
            {session.initials}
          </span>
          <span className="min-w-0 leading-tight">
            <b className="block truncate text-[14px]">{session.name}</b>
            <span className="text-[12.5px] text-white/65">{t(session.role)}</span>
          </span>
        </div>
        <Link
          href="/account/password"
          className="mt-2 flex w-full items-center gap-3 rounded-[var(--r-sm)] px-3 py-2.5 text-[14.5px] font-medium text-white/80 hover:bg-white/[0.08]"
        >
          <Icon name="lock" size={18} />
          <T>{"Change password"}</T>
        </Link>
        <button
          type="button"
          onClick={logout}
          className="mt-2 flex w-full items-center gap-3 rounded-[var(--r-sm)] px-3 py-2.5 text-[14.5px] font-medium text-white/80 hover:bg-white/[0.08]"
        >
          <Icon name="logout" size={18} />
          <T>{"Logout"}</T>
        </button>
      </div>
    </div>
  );

  return (
    <ToastProvider>
      <div className="min-h-screen bg-[color:var(--bg)] lg:grid lg:grid-cols-[260px_minmax(0,1fr)]">
        <aside className="sticky top-0 hidden h-screen lg:block">{sidebar}</aside>

        {open && (
          <div className="fixed inset-0 z-[70] lg:hidden" role="dialog" aria-modal="true" aria-label={t("Admin menu")}>
            <button
              type="button"
              aria-label={t("Close menu")}
              onClick={() => setOpen(false)}
              className="absolute inset-0 bg-[rgba(18,35,63,.5)]"
            />
            <div className="absolute inset-y-0 left-0 w-[280px] max-w-[85vw]">{sidebar}</div>
          </div>
        )}

        <div className="min-w-0">
          <header className="sticky top-0 z-40 flex h-[68px] items-center gap-3 border-b border-[color:var(--line)] bg-[color:var(--surface)] px-4 sm:px-6">
            <button
              type="button"
              aria-label={t("Open menu")}
              onClick={() => setOpen(true)}
              className="grid size-10 place-items-center rounded-[var(--r-sm)] border border-[color:var(--line)] lg:hidden"
            >
              <Icon name="menu" size={20} />
            </button>
            {pathname !== "/admin" && <BackButton fallback="/admin" />}
            <div className="min-w-0 leading-tight">
              <p className="truncate text-[12px] text-[color:var(--muted)]"><T>{"Admin console"}</T></p>
              <h1 className="truncate text-[18px] font-bold">{t(title)}</h1>
            </div>
            <div className="ms-auto shrink-0">
              <NotificationsMenu role="admin" />
            </div>
          </header>
          <main className="mx-auto w-full max-w-[1180px] px-4 pb-16 pt-6 sm:px-6">{children}</main>
        </div>
      </div>
    </ToastProvider>
  );
}
