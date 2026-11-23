"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, ChevronRight, Globe, Menu, Plus, X } from "lucide-react";
import { NAV_ITEMS } from "@/lib/navigation";
import { cn } from "@/lib/utils";
import type { Role } from "@/types";
import { buttonStyles } from "@/components/ui/Button";
import { Logo } from "./Logo";
import { AccountMenu } from "./AccountMenu";

interface NavbarProps {
  /** Mock role until backend auth is ready. "guest" = logged out. */
  role?: Role;
  user?: { name: string; subtitle?: string } | null;
  onLogout?: () => void;
}

function LanguageSwitch({ className }: { className?: string }) {
  // Visual only for now; i18n/RTL wiring comes later.
  return (
    <div className={cn("flex items-center gap-1.5 text-sm text-muted", className)}>
      <span className="font-semibold text-ink">EN</span>
      <span aria-hidden>|</span>
      <span lang="ar" className="font-arabic">عربي</span>
    </div>
  );
}

export function Navbar({ role = "guest", user = null, onLogout }: NavbarProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const items = NAV_ITEMS[role];
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white">
      <div className="container-page flex h-[68px] items-center gap-8 lg:h-20">
        <Logo />

        {/* Desktop links */}
        <nav aria-label="Main" className="hidden h-full items-stretch gap-8 lg:flex">
          {items.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive(item.href) ? "page" : undefined}
              className={cn(
                "relative flex items-center text-sm font-medium text-ink/80 hover:text-ink",
                isActive(item.href) && "font-semibold text-ink after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-cone",
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        {/* Desktop actions */}
        <div className="ml-auto hidden items-center gap-5 lg:flex">
          <span className="flex items-center gap-1.5">
            <Globe className="size-4 text-muted" aria-hidden />
            <LanguageSwitch />
          </span>
          {user ? (
            <>
              {role === "resident" && (
                <Link href="/report/new" className={buttonStyles({ variant: "primary" })}>
                <Plus className="size-4" aria-hidden /> Report an Issue
              </Link>
              )}
              <button type="button" aria-label="Notifications" className="relative flex size-10 items-center justify-center rounded-lg border border-line hover:bg-paper">
                <Bell className="size-[18px]" aria-hidden />
                <span className="absolute right-2 top-2 size-2 rounded-full bg-cone" aria-hidden />
              </button>
              <AccountMenu user={user} onLogout={onLogout} />
            </>
          ) : (
            <>
              <Link href="/login" className="text-sm font-semibold hover:underline">Login</Link>
              <Link href="/signup" className={buttonStyles({ variant: "outline" })}>Sign Up</Link>
            </>
          )}
        </div>

        {/* Mobile controls */}
        <div className="ml-auto flex items-center gap-3 lg:hidden">
          {!user && <Link href="/login" className="text-sm font-semibold">Login</Link>}
          <button
            type="button"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="mobile-menu"
            onClick={() => setOpen((v) => !v)}
            className={cn("flex size-11 items-center justify-center rounded-lg border", open ? "border-ink bg-ink text-white" : "border-line bg-white")}
          >
            {open ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      {open && (
        <div id="mobile-menu" className="fixed inset-x-0 bottom-0 top-[68px] z-40 flex flex-col overflow-y-auto bg-white lg:hidden">
          <nav aria-label="Mobile" className="px-4 pt-3">
            {items.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive(item.href) ? "page" : undefined}
                className={cn("flex items-center gap-4 rounded-xl px-4 py-4 text-lg font-medium", isActive(item.href) && "bg-paper font-semibold")}
              >
                <item.icon className="size-5" aria-hidden />
                <span className="flex-1">{item.label}</span>
                <ChevronRight className="size-5 text-muted" aria-hidden />
              </Link>
            ))}
          </nav>
          {!user && (
            <div className="mt-4 space-y-3 border-t border-line px-5 pt-6">
              <Link href="/login" className={buttonStyles({ variant: "outline", size: "lg", fullWidth: true })}>Login</Link>
              <Link href="/signup" className={buttonStyles({ variant: "secondary", size: "lg", fullWidth: true })}>Sign Up</Link>
            </div>
          )}
          {user && onLogout && (
            <div className="mt-4 border-t border-line px-5 pt-6">
              <button type="button" onClick={onLogout} className={buttonStyles({ variant: "outline", size: "lg", fullWidth: true })}>Log out</button>
            </div>
          )}
          <div className="mt-auto border-t border-line px-5 py-5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-sm text-muted"><Globe className="size-4" aria-hidden /> Language</span>
              <LanguageSwitch />
            </div>
            <div className="mt-5 flex gap-5 text-sm text-muted">
              <Link href="/about">About</Link>
              <Link href="/contact">Contact</Link>
              <Link href="/privacy">Privacy Policy</Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
