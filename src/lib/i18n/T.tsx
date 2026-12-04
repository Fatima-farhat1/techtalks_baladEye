"use client";

import { useLanguage } from "./LanguageProvider";

/** t() for server components: <T>Some English text</T>. */
export function T({ children }: { children: string }) {
  const { t } = useLanguage();
  return <>{t(children)}</>;
}
