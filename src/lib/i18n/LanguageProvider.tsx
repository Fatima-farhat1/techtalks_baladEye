"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { AR } from "./dictionary";

export type Lang = "en" | "ar";
const KEY = "baladeye.lang";

interface LanguageContextValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
  /** Translate an English UI string (returns it unchanged in English or when no translation exists). */
  t: (text: string) => string;
}

const LanguageContext = createContext<LanguageContextValue>({ lang: "en", setLang: () => {}, t: (s) => s });

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");

  // Restore the saved language after the first render (keeps server and client HTML identical).
  useEffect(() => {
    try {
      if (localStorage.getItem(KEY) === "ar") setLangState("ar");
    } catch { /* storage unavailable */ }
  }, []);

  // Keep <html lang dir> in sync: Arabic is right-to-left.
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  }, [lang]);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    try { localStorage.setItem(KEY, next); } catch { /* ignore */ }
  }, []);

  const t = useCallback((text: string) => (lang === "ar" ? (AR[text] ?? text) : text), [lang]);
  const value = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export const useLanguage = () => useContext(LanguageContext);
