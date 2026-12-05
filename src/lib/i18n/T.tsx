"use client";

import { Fragment, type ReactNode } from "react";
import { useLanguage, type Lang } from "./LanguageProvider";

/** t() for server components: <T>Some English text</T>. */
export function T({ children }: { children: string }) {
  const { t } = useLanguage();
  return <>{t(children)}</>;
}

/**
 * A sentence with links, bold words or numbers inside, translated as one string so the
 * Arabic can put them in its own order:
 *   <Trans text="Use the {contact} page." parts={{ contact: <Link href="/contact"><T>Contact</T></Link> }} />
 * The dictionary entry keeps the {names}.
 */
export function Trans({ text, parts }: { text: string; parts: Record<string, ReactNode> }) {
  const { t } = useLanguage();
  return (
    <>
      {t(text)
        .split(/(\{\w+\})/)
        .map((piece, i) => {
          const name = piece.match(/^\{(\w+)\}$/)?.[1];
          return <Fragment key={i}>{name && name in parts ? parts[name] : piece}</Fragment>;
        })}
    </>
  );
}

/** For props that may be text or elements (labels, errors): translates only text. */
export function Tx({ children }: { children?: ReactNode }) {
  const { t } = useLanguage();
  return <>{typeof children === "string" ? t(children) : children}</>;
}

/**
 * Status-history notes stored with a name or reason in them ("Assigned to Beirut Municipality").
 * The pattern is translated; `translatePart` says whether the inserted part is a dictionary
 * word (a municipality, a flag reason) or a person's name, which stays as written.
 */
const NOTE_PATTERNS: [RegExp, string, boolean][] = [
  [/^Submitted by (.+)$/, "Submitted by {x}", false],
  [/^Assigned to (.+)$/, "Assigned to {x}", true],
  [/^Unpublished after flag: (.+)$/, "Unpublished after flag: {x}", true],
];

export function Note({ children }: { children: string }) {
  for (const [pattern, text, translatePart] of NOTE_PATTERNS) {
    const part = children.match(pattern)?.[1];
    if (part) return <Trans text={text} parts={{ x: translatePart ? <T>{part}</T> : part }} />;
  }
  return <T>{children}</T>;
}

/** Who someone is to others: their username in the chosen language, else their Google name. */
export interface Named {
  username?: string;
  usernameAr?: string;
  fullName?: string;
}
export const displayName = (user: Named, lang: Lang) =>
  (lang === "ar" && user.usernameAr) || user.username || user.fullName || "";

/** <UserName user={user} />: the username in the chosen language. */
export function UserName({ user }: { user: Named }) {
  const { lang } = useLanguage();
  return <>{displayName(user, lang)}</>;
}

const DATE_FORMATS = {
  date: { day: "numeric", month: "short", year: "numeric" },
  short: { day: "numeric", month: "short" },
  day: { day: "numeric", month: "long", year: "numeric" },
  long: { weekday: "long", day: "numeric", month: "long", year: "numeric" },
  datetime: { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" },
} satisfies Record<string, Intl.DateTimeFormatOptions>;

/**
 * A date in the chosen language (Beirut time, Western digits in both languages so server
 * and client agree): <LocalDate iso={report.submittedAt} />.
 */
export function LocalDate({ iso, kind = "date" }: { iso: string | Date; kind?: keyof typeof DATE_FORMATS }) {
  const { lang } = useLanguage();
  const locale = lang === "ar" ? "ar-LB-u-nu-latn" : "en-GB";
  return <>{new Date(iso).toLocaleString(locale, { ...DATE_FORMATS[kind], timeZone: "Asia/Beirut" })}</>;
}
