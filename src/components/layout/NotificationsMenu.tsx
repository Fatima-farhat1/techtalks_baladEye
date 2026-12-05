"use client";

import { LocalDate } from "@/lib/i18n/T";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell } from "lucide-react";
import { getNotifications, markNotificationsRead, type AppNotification } from "@/lib/api/notifications";
import { } from "@/lib/format";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { cn } from "@/lib/utils";
import type { ReportStatus, Role } from "@/types";
import { TranslatedText } from "@/components/reports/TranslatedText";

const TITLE: Record<ReportStatus, string> = {
  pending: "You submitted a report",
  under_review: "Moderator review started",
  approved: "Report approved",
  in_progress: "Repair in progress",
  waiting_confirmation: "Repair evidence sent, waiting for confirmation",
  resolved: "Completion approved",
  rejected: "Report rejected",
};

/** How often the bell asks for new items while the tab is visible. */
const POLL_MS = 30_000;

/** The empty-state hint for each role. */
const EMPTY_HINT: Record<Role, string> = {
  resident: "Updates on your reports will appear here.",
  admin: "New reports, flags, messages and repair evidence will appear here.",
  municipality: "Reports assigned to you will appear here.",
  guest: "Updates on your reports will appear here.",
};

/**
 * Bell with a dropdown of the signed-in user's notifications: status updates on a resident's
 * reports, or the work waiting for an admin or a municipality. Stored in the database
 * (GET /api/notifications), so they follow the user across browsers; refreshed every 30 s
 * while the tab is visible, when the tab comes back, and when the menu opens.
 */
export function NotificationsMenu({ role }: { role: Role }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<AppNotification[]>([]);
  const [unread, setUnread] = useState(0);
  const ref = useRef<HTMLDivElement>(null);

  const load = useCallback(() => {
    getNotifications()
      .then((data) => { setItems(data.items); setUnread(data.unread); })
      .catch(() => {});
  }, []);

  useEffect(() => {
    load();
    const visible = () => document.visibilityState === "visible";
    const timer = setInterval(() => visible() && load(), POLL_MS);
    const onVisible = () => visible() && load();
    document.addEventListener("visibilitychange", onVisible);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", onVisible); };
  }, [load]);

  useEffect(() => {
    if (!open) return;
    load(); // refresh when opened
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open, load]);

  function markAllRead() {
    setItems((list) => list.map((i) => ({ ...i, read: true })));
    setUnread(0);
    markNotificationsRead().then((data) => setUnread(data.unread)).catch(() => load());
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button" aria-label={t("Notifications")} aria-haspopup="menu" aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="relative flex size-10 items-center justify-center rounded-lg border border-line bg-white hover:bg-paper"
      >
        <Bell className="size-[18px]" aria-hidden />
        {unread > 0 && (
          <span className="absolute -end-1 -top-1 grid min-w-[18px] place-items-center rounded-full bg-cone px-1 text-[11px] font-bold leading-[18px] text-white">
            {unread}
          </span>
        )}
      </button>

      {open && (
        <div role="menu" className="absolute end-0 top-full z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-line bg-white shadow-lg">
          <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
            <p className="text-sm font-bold">{t("Notifications")}</p>
            {unread > 0 && (
              <button type="button" onClick={markAllRead} className="text-small font-semibold text-link hover:underline">
                {t("Mark all as read")}
              </button>
            )}
          </div>
          {items.length === 0 ? (
            <div className="px-4 py-8 text-center">
              <p className="text-sm font-semibold">{t("No notifications yet")}</p>
              <p className="mt-1 text-small font-normal text-muted">{t(EMPTY_HINT[role])}</p>
            </div>
          ) : (
            <ul className="max-h-96 divide-y divide-line overflow-y-auto">
              {items.map((i) => (
                <li key={i.id}>
                  <Link
                    href={i.link} role="menuitem" onClick={() => setOpen(false)}
                    className={cn("flex gap-3 px-4 py-3 hover:bg-paper", !i.read && "bg-cone/5")}
                  >
                    <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", !i.read ? "bg-cone" : "bg-transparent")} aria-hidden />
                    <span className="min-w-0 text-sm">
                      <span className={cn("block", !i.read ? "font-bold" : "font-semibold")}>{t(i.text ?? (i.status ? TITLE[i.status] : "Notification"))}</span>
                      {(i.code || i.title) && (
                        <span className="block truncate font-normal text-muted">{i.code && `#${i.code} `}
                          {i.reportId ? <TranslatedText reportId={i.reportId} field="title">{i.title}</TranslatedText> : i.title}
                        </span>
                      )}
                      <span className="block text-small font-normal text-muted"><LocalDate iso={i.date} kind="short" /></span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
