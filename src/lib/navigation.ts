import { Camera, FileText, Home, Info, LayoutDashboard, Map, ShieldCheck, type LucideIcon } from "lucide-react";
import type { Role } from "@/types";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

// UI navigation only. Real authorization is enforced by the backend (TB-19).
const RESIDENT_NAV: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "My Reports", href: "/my-reports", icon: FileText },
  { label: "Explore Reports", href: "/explore", icon: Map },
  { label: "How It Works", href: "/how-it-works", icon: Info },
];

export const NAV_ITEMS: Record<Role, NavItem[]> = {
  guest: [
    { label: "Home", href: "/", icon: Home },
    { label: "Explore Reports", href: "/explore", icon: Map },
    { label: "Report an Issue", href: "/report/new", icon: Camera },
    { label: "How It Works", href: "/how-it-works", icon: Info },
  ],
  resident: RESIDENT_NAV,
  // Placeholders, completed in TB-19 / Sprint 3
  municipality: [{ label: "Assigned Reports", href: "/municipality", icon: FileText }],
  // An admin has every resident page too, plus the console.
  admin: [{ label: "Admin Console", href: "/admin", icon: ShieldCheck }, ...RESIDENT_NAV],
};

export const FOOTER_LINKS = {
  Platform: [
    { label: "Explore Reports", href: "/explore" },
    { label: "Report an Issue", href: "/report/new" },
    { label: "How It Works", href: "/how-it-works" },
  ],
  BaladEye: [
    { label: "About", href: "/about" },
    { label: "Contact", href: "/contact" },
    { label: "Privacy Policy", href: "/privacy" },
  ],
  Help: [
    { label: "FAQ", href: "/faq" },
    { label: "Community guidelines", href: "/guidelines" },
    { label: "Report misuse", href: "/report-misuse" },
  ],
};

// Where each role lands after login (UI routing only, not authorization).
export const ROLE_HOME: Record<Exclude<Role, "guest">, string> = {
  resident: "/dashboard",
  municipality: "/municipality",
  admin: "/admin",
};

/**
 * A `next` value is only followed when it is a page of this site: it starts with one "/" and is
 * not "//host" or "/\host" (browsers read both as another site), nor the login page itself.
 */
export function safeNextPath(next: string | null | undefined): string | null {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return null;
  // Not back into the sign-in steps themselves.
  if (/^\/(login|welcome|continue|api\/auth)(\/|\?|$)/.test(next)) return null;
  return next;
}

/** /login, with the page to return to after logging in. */
export function loginPath(returnTo?: string | null): string {
  const next = safeNextPath(returnTo);
  return next ? `/login?next=${encodeURIComponent(next)}` : "/login";
}
