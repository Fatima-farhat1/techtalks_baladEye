"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { Icon } from "@/features/reports/components/Icon";
import { useLanguage } from "@/lib/i18n/LanguageProvider";

interface ToastItem {
  id: number;
  kind: "success" | "error";
  text: string;
}

const Ctx = createContext<(kind: ToastItem["kind"], text: string) => void>(() => {});

/** Success / error feedback after admin actions (design: "approve confirmation toast"). */
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const { t } = useLanguage();
  const [items, setItems] = useState<ToastItem[]>([]);

  const push = useCallback((kind: ToastItem["kind"], text: string) => {
    const id = Date.now() + Math.random();
    setItems((x) => [...x, { id, kind, text }]);
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), kind === "error" ? 7000 : 4500);
  }, []);

  const value = useMemo(() => push, [push]);

  return (
    <Ctx.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed bottom-4 right-4 z-[100] flex w-[min(380px,calc(100vw-32px))] flex-col gap-2"
      >
        {items.map((item) => (
          <div
            key={item.id}
            role={item.kind === "error" ? "alert" : "status"}
            className={`pointer-events-auto flex items-start gap-2.5 rounded-[var(--r-sm)] px-4 py-3 text-[14px] font-medium text-white shadow-[0_8px_24px_rgba(18,35,63,.25)] ${
              item.kind === "success" ? "bg-[color:var(--green)]" : "bg-[color:var(--red)]"
            }`}
          >
            <Icon name={item.kind === "success" ? "circlecheck" : "alert"} size={18} className="mt-0.5 shrink-0" />
            <span className="flex-1">{t(item.text)}</span>
            <button
              type="button"
              aria-label={t("Dismiss")}
              onClick={() => setItems((x) => x.filter((i) => i.id !== item.id))}
              className="opacity-80 hover:opacity-100"
            >
              <Icon name="x" size={14} />
            </button>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export const useToast = () => useContext(Ctx);
