"use client";

import { useEffect, useId, useRef, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { Tx } from "@/lib/i18n/T";

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children?: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg";
  closeOnOverlay?: boolean;
}

const widths = { sm: "max-w-md", md: "max-w-xl", lg: "max-w-4xl" };
const noSubscription = () => () => {};

export function Modal({ open, onClose, title, description, children, footer, size = "md", closeOnOverlay = true }: ModalProps) {
  const { t } = useLanguage();
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  // False while rendering on the server, true in the browser: the portal needs document.
  const mounted = useSyncExternalStore(noSubscription, () => true, () => false);
  // Callers pass a new onClose on every render. Read it through a ref so the effect below
  // runs only when the dialog opens or closes; otherwise each keystroke moved focus away.
  const onCloseRef = useRef(onClose);
  useEffect(() => { onCloseRef.current = onClose; });

  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCloseRef.current();
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKey);
      previouslyFocused?.focus();
    };
  }, [open]);

  if (!open || !mounted) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 p-0 sm:items-center sm:p-6"
      onMouseDown={(e) => closeOnOverlay && e.target === e.currentTarget && onClose()}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={cn(
          "flex max-h-[90vh] w-full flex-col overflow-hidden rounded-t-xl bg-white shadow-2xl outline-none sm:rounded-xl",
          widths[size],
        )}
      >
        <div className="flex items-start justify-between gap-4 p-6 pb-3">
          <div>
            <h2 id={titleId} className="text-h2 text-ink"><Tx>{title}</Tx></h2>
            {description && <p className="mt-1 text-sm font-normal text-muted"><Tx>{description}</Tx></p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("Close")}
            className="rounded-lg p-1.5 text-ink hover:bg-ink/5"
          >
            <X className="size-5" aria-hidden />
          </button>
        </div>
        <div className="overflow-y-auto px-6 pb-6">{children}</div>
        {footer && <div className="flex justify-end gap-3 border-t border-line bg-paper/60 px-6 py-4">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
