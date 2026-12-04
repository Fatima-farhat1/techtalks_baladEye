"use client";

import { useEffect, useId, useRef, useState } from "react";
import { AlertTriangle, Check, ChevronDown } from "lucide-react";
import { CategoryIcon } from "@/components/ui";
import { CATEGORY_OPTIONS } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { IssueCategory } from "@/types";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { T, Tx } from "@/lib/i18n/T";

interface Props { value: IssueCategory | ""; onChange: (v: IssueCategory) => void; error?: string }

export function CategorySelect({ value, onChange, error }: Props) {
  const { t } = useLanguage();
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const selected = CATEGORY_OPTIONS.find((c) => c.id === value);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  function pick(i: number) { onChange(CATEGORY_OPTIONS[i].id); setOpen(false); }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") return setOpen(false);
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) { setOpen(true); return; }
      setActive((i) => (i + (e.key === "ArrowDown" ? 1 : -1) + CATEGORY_OPTIONS.length) % CATEGORY_OPTIONS.length);
    }
    if (e.key === "Enter" && open) { e.preventDefault(); pick(active); }
  }

  return (
    <div ref={ref} className="relative max-w-md">
      <label id={`${id}-label`} className="mb-1.5 block text-sm font-semibold"><T>{"Issue category"}</T></label>
      <button
        type="button" role="combobox" aria-expanded={open} aria-haspopup="listbox" aria-controls={`${id}-list`}
        aria-labelledby={`${id}-label`} aria-invalid={!!error} onKeyDown={onKeyDown}
        onClick={() => { setOpen((o) => !o); setActive(Math.max(0, CATEGORY_OPTIONS.findIndex((c) => c.id === value))); }}
        className={cn("flex h-12 w-full items-center gap-3 rounded-lg border bg-white px-3 text-left", open ? "border-link ring-4 ring-link/15" : error ? "border-status-rejected ring-4 ring-status-rejected/10" : "border-line")}
      >
        {selected ? <CategoryIcon category={selected.id} size="sm" /> : null}
        <span className={cn("flex-1", !selected && "text-muted/70")}>{selected?.label ?? t("Choose a category")}</span>
        <ChevronDown className={cn("size-4 text-muted transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      {open && (
        <ul id={`${id}-list`} role="listbox" className="absolute z-20 mt-2 w-full rounded-xl border border-line bg-white p-1.5 shadow-lg">
          {CATEGORY_OPTIONS.map((c, i) => (
            <li
              key={c.id} role="option" aria-selected={c.id === value}
              onMouseEnter={() => setActive(i)} onClick={() => pick(i)}
              className={cn("flex cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-semibold", i === active && "bg-paper")}
            >
              <CategoryIcon category={c.id} size="sm" />
              <span className="flex-1"><T>{c.label}</T></span>
              {c.id === value && <Check className="size-4" aria-hidden />}
            </li>
          ))}
        </ul>
      )}
      {error && <p role="alert" className="mt-1.5 flex items-center gap-1.5 text-small text-status-rejected"><AlertTriangle className="size-3.5" aria-hidden /> <Tx>{error}</Tx></p>}
    </div>
  );
}
