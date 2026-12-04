"use client";

import { useEffect, useRef } from "react";
import { Tx } from "@/lib/i18n/T";

/**
 * Accessible modal built on the native <dialog> element: focus is trapped,
 * Esc closes it, and focus returns to the trigger. Click on the backdrop closes.
 */
export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  busy = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  /** While true the dialog cannot be dismissed (an action is running). */
  busy?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current && !busy) onClose();
      }}
      className="m-auto w-[min(480px,calc(100vw-32px))] rounded-[var(--r)] border border-[color:var(--line)] bg-[color:var(--surface)] p-0 text-[color:var(--ink)] shadow-[0_20px_60px_rgba(18,35,63,.3)] backdrop:bg-[rgba(18,35,63,.45)]"
    >
      {open && (
        <div className="p-6">
          <h2 className="text-[19px] font-bold"><Tx>{title}</Tx></h2>
          {description && <p className="mt-1 text-[14px] text-[color:var(--muted)]"><Tx>{description}</Tx></p>}
          <div className="mt-4">{children}</div>
        </div>
      )}
    </dialog>
  );
}
