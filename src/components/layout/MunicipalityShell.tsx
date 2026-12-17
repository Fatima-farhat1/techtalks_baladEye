"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BackButton } from "@/components/ui/BackButton";
import { Icon, type IconName } from "@/features/reports/components/Icon";
import { getInitials } from "@/lib/utils";
import { Logo } from "./SiteChrome";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { LanguageSwitch } from "./LanguageSwitch";
import { NotificationsMenu } from "./NotificationsMenu";

const NAV: { href: string; label: string; icon: IconName; active: (p: string) => boolean }[] = [
  { href: "/municipality", label: "Assigned reports", icon: "building", active: (p) => p === "/municipality" || p.startsWith("/municipality/reports") },
  { href: "/municipality/map", label: "Map view", icon: "map", active: (p) => p.startsWith("/municipality/map") },
];

/** Municipality frame: navy sidebar (drawer on small screens) + top bar, same look as the admin console. */
export function MunicipalityShell({ user, onLogout, children }: { user: { name: string; subtitle?: string }; onLogout: () => void; children: ReactNode }) {
  const { t } = useLanguage();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const title = pathname.startsWith("/municipality/map") ? "Map view" : pathname.startsWith("/municipality/reports") ? "Report details" : "Assigned reports";

  const sidebar = (
    <div className="flex h-full flex-col bg-[color:var(--ink)] text-white">
      <div className="px-5 pb-2 pt-5">
        <Logo onDark />
        <p className="mt-3 text-[11px] font-bold uppercase tracking-[.1em] text-white/60">{t("Municipality")}</p>
      </div>
      <nav aria-label={t("Municipality")} className="mt-4 flex-1 overflow-y-auto px-3">
        <p className="px-2 pb-1.5 text-[11px] font-bold uppercase tracking-[.08em] text-white/50">{t("Work")}</p>
        <ul className="grid gap-1">
          {NAV.map((n) => {
            const on = n.active(pathname);
            return (
              <li key={n.href}>
                <Link
                  href={n.href} onClick={() => setOpen(false)} aria-current={on ? "page" : undefined}
                  className={`flex items-center gap-3 rounded-[var(--r-sm)] px-3 py-2.5 text-[14.5px] font-medium ${on ? "bg-white/[0.12] text-white" : "text-white/80 hover:bg-white/[0.08]"}`}
                >
                  <Icon name={n.icon} size={18} />
                  <span className="flex-1">{t(n.label)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="p-3">
        <div className="flex items-center gap-3 rounded-[var(--r-sm)] bg-white/10 p-3">
          <span className="grid size-9 place-items-center rounded-full bg-[color:var(--terra)] text-[13px] font-bold">{getInitials(user.name)}</span>
          <span className="min-w-0 leading-tight">
            <b className="block truncate text-[14px]">{user.name}</b>
            <span className="text-[12.5px] text-white/65">{user.subtitle}</span>
          </span>
        </div>
        <Link href="/account/password" className="mt-2 flex w-full items-center gap-3 rounded-[var(--r-sm)] px-3 py-2.5 text-[14.5px] font-medium text-white/80 hover:bg-white/[0.08]">
          <Icon name="lock" size={18} /> {t("Change password")}
        </Link>
        <button type="button" onClick={onLogout} className="mt-2 flex w-full items-center gap-3 rounded-[var(--r-sm)] px-3 py-2.5 text-[14.5px] font-medium text-white/80 hover:bg-white/[0.08]">
          <Icon name="logout" size={18} /> {t("Logout")}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[color:var(--bg)] text-[color:var(--ink)] lg:grid lg:grid-cols-[260px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-screen lg:block">{sidebar}</aside>
      {open && (
        <div className="fixed inset-0 z-[70] lg:hidden" role="dialog" aria-modal="true" aria-label={t("Menu")}>
          <button type="button" aria-label={t("Close menu")} onClick={() => setOpen(false)} className="absolute inset-0 bg-[rgba(18,35,63,.5)]" />
          <div className="absolute inset-y-0 left-0 w-[280px] max-w-[85vw]">{sidebar}</div>
        </div>
      )}
      <div className="min-w-0">
        <header className="sticky top-0 z-40 flex h-[68px] items-center gap-3 border-b border-[color:var(--line)] bg-[color:var(--surface)] px-4 sm:px-6">
          <button type="button" aria-label={t("Open menu")} onClick={() => setOpen(true)} className="grid size-10 place-items-center rounded-[var(--r-sm)] border border-[color:var(--line)] lg:hidden">
            <Icon name="menu" size={20} />
          </button>
          {pathname !== "/municipality" && <BackButton fallback="/municipality" />}
          <div className="min-w-0 leading-tight">
            <p className="truncate text-[12px] text-[color:var(--muted)]">{t("Municipality")}</p>
            <p className="truncate text-[18px] font-bold">{t(title)}</p>
          </div>
          <div className="ms-auto flex shrink-0 items-center gap-3"><LanguageSwitch /><NotificationsMenu role="municipality" /></div>
        </header>
        <main>{children}</main>
      </div>
    </div>
  );
}
