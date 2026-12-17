"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown, Lock, LogOut } from "lucide-react";
import { getInitials } from "@/lib/utils";
import { T } from "@/lib/i18n/T";

export function AccountMenu({ user, onLogout }: { user: { name: string; subtitle?: string }; onLogout?: () => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button type="button" aria-haspopup="menu" aria-expanded={open} aria-label={user.name} onClick={() => setOpen((v) => !v)} className="flex items-center gap-3 rounded-lg">
        <span className="flex size-10 items-center justify-center rounded-full bg-[#3A6A8F] text-sm font-bold text-white">{getInitials(user.name)}</span>
        <span className="hidden text-left leading-tight xl:block">
          <span className="block text-sm font-semibold">{user.name}</span>
          {user.subtitle && <span className="block text-small font-normal text-muted">{user.subtitle}</span>}
        </span>
        <ChevronDown className="size-4 text-muted" aria-hidden />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full z-50 mt-2 w-48 rounded-xl border border-line bg-white p-1.5 shadow-lg">
          <Link
            role="menuitem" href="/account/password" onClick={() => setOpen(false)}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-semibold text-ink hover:bg-paper"
          >
            <Lock className="size-4" aria-hidden /> <T>{"Change password"}</T>
          </Link>
          <button
            role="menuitem" type="button"
            onClick={() => { setOpen(false); onLogout?.(); }}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-semibold text-status-rejected-text hover:bg-status-rejected/5"
          >
            <LogOut className="size-4" aria-hidden /> <T>{"Logout"}</T>
          </button>
        </div>
      )}
    </div>
  );
}
