"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

export type Lang = "en" | "ar";
const KEY = "baladeye.lang";
/** Machine translations of strings missing from the dictionary (POST /api/translate, cached in MongoDB). */
const AUTO_KEY = "baladeye.auto-ar";
const BATCH = 50;
const BATCH_CHARS = 300;

interface LanguageContextValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
  /** Translate an English UI string (returns it unchanged in English or when no translation exists). */
  t: (text: string) => string;
}

const LanguageContext = createContext<LanguageContextValue>({ lang: "en", setLang: () => {}, t: (s) => s });

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");
  // The hand-written Arabic dictionary is large and unused in English: load it only when needed.
  const [AR, setAR] = useState<Record<string, string> | null>(null);
  const [auto, setAuto] = useState<Record<string, string>>({});
  const queue = useRef(new Set<string>());
  const asked = useRef(new Set<string>());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Restore the saved language after the first render (keeps server and client HTML identical).
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- browser storage, see above */
    try {
      if (localStorage.getItem(KEY) === "ar") setLangState("ar");
      setAuto(JSON.parse(localStorage.getItem(AUTO_KEY) ?? "{}") as Record<string, string>);
    } catch { /* storage unavailable */ }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  // Sends the strings t() could not translate, a few at a time, once per page visit.
  const flush = useCallback(async () => {
    timer.current = null;
    while (queue.current.size) {
      // Keep each request small enough for low daily translation allowances.
      const texts: string[] = [];
      let chars = 0;
      for (const value of queue.current) {
        if (texts.length >= BATCH || chars + value.length > BATCH_CHARS) break;
        texts.push(value);
        chars += value.length;
      }
      texts.forEach((text) => queue.current.delete(text));
      try {
        const res = await fetch("/api/translate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ texts }),
        });
        const { translations } = (await res.json()) as { translations?: Record<string, string> };
        if (translations && Object.keys(translations).length) {
          setAuto((current) => {
            const next = { ...current, ...translations };
            try { localStorage.setItem(AUTO_KEY, JSON.stringify(next)); } catch { /* ignore */ }
            return next;
          });
        }
      } catch { /* stays in English */ }
    }
  }, []);

  const request = useCallback((text: string) => {
    if (asked.current.has(text) || !text.trim() || text.length > 300) return;
    asked.current.add(text);
    queue.current.add(text);
    timer.current ??= setTimeout(flush, 150);
  }, [flush]);

  useEffect(() => {
    if (lang === "ar" && !AR) void import("./dictionary").then((m) => setAR(m.AR));
  }, [lang, AR]);

  // Keep <html lang dir> in sync: Arabic is right-to-left.
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  }, [lang]);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    try { localStorage.setItem(KEY, next); } catch { /* ignore */ }
  }, []);

  const t = useCallback(
    (text: string) => {
      if (lang !== "ar" || !AR) return text; // English, or the dictionary is still loading
      // The hand-written dictionary wins; machine translation only fills the gaps.
      const known = AR[text] ?? auto[text];
      if (known) return known;
      // Already Arabic (a label translated by its caller, or Arabic report text): leave it.
      if (/[\u0600-\u06FF]/.test(text)) return text;
      request(text);
      return text;
    },
    [lang, AR, auto, request],
  );
  const value = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export const useLanguage = () => useContext(LanguageContext);
