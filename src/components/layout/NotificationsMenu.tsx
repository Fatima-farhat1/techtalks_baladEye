"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Bell } from "lucide-react";
import { getMyReports } from "@/lib/api/reports";
import { formatShortDate } from "@/lib/format";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { cn } from "@/lib/utils";
import type { Report, ReportStatus, Role } from "@/types";

const KEY = "baladeye.notif-seen";

const TITLE: Record<ReportStatus, string> = {
  pending: "You submitted a report",
  under_review: "Moderator review started",
  approved: "Report approved",
  in_progress: "Repair in progress",
  waiting_confirmation: "Repair evidence sent, waiting for confirmation",
  resolved: "Completion approved",
  rejected: "Report rejected",
};

/**
 * Bell with a dropdown of status updates on the resident's own reports.
 * "Unread" = updates newer than the last time "Mark all as read" was pressed
 * (stored in this browser). Other roles see the empty state.
 */
export function NotificationsMenu({ role }: { role: Role }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [reports, setReports] = useState<Report[] | null>(null);
  const [seen, setSeen] = useState(0);
  const ref = useRef<HTMLDivElement>(null);

  const load = useCallback(() => {
    if (role !== "resident") return;
    getMyReports().then(setReports).catch(() => {});
  }, [role]);

  useEffect(() => {
    try { setSeen(Number(localStorage.getItem(KEY)) || 0); } catch { /* ignore */ }
    load();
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

  const items = useMemo(
    () =>
      (reports ?? [])
        .flatMap((r) =>
          r.history
            .filter((h) => h.status !== "pending")
            .map((h) => ({ key: `${r.id}-${h.status}-${h.date}`, reportId: r.id, code: r.code, title: r.title, status: h.status, time: +new Date(h.date), date: h.date })),
        )
        .sort((a, b) => b.time - a.time)
        .slice(0, 8),
    [reports],
  );
  const unread = items.filter((i) => i.time > seen).length;

  function markAllRead() {
    const now = Date.now();
    setSeen(now);
    try { localStorage.setItem(KEY, String(now)); } catch { /* ignore */ }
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
              <p className="mt-1 text-small font-normal text-muted">{t("Updates on your reports will appear here.")}</p>
            </div>
          ) : (
            <ul className="max-h-96 divide-y divide-line overflow-y-auto">
              {items.map((i) => (
                <li key={i.key}>
                  <Link
                    href={`/report/${i.reportId}`} role="menuitem" onClick={() => setOpen(false)}
                    className={cn("flex gap-3 px-4 py-3 hover:bg-paper", i.time > seen && "bg-cone/5")}
                  >
                    <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", i.time > seen ? "bg-cone" : "bg-transparent")} aria-hidden />
                    <span className="min-w-0 text-sm">
                      <span className={cn("block", i.time > seen ? "font-bold" : "font-semibold")}>{t(TITLE[i.status])}</span>
                      <span className="block truncate font-normal text-muted">#{i.code} {i.title}</span>
                      <span className="block text-small font-normal text-muted">{formatShortDate(i.date)}</span>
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
