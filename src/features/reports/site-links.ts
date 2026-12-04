/**
 * Links used by the shared header / footer / page chrome.
 *
 * Only "/" and "/reports" exist today. Everything else is a PLACEHOLDER that
 * shows a 404 until the real page is built. Update here when routes land.
 */
export const SITE_LINKS = {
  home: "/",
  explore: "/explore",
  reportIssue: "/report/new",
  howItWorks: "/how-it-works",
  login: "/login",
  signup: "/signup",
  about: "/about",
  contact: "/contact",
  privacy: "/privacy",
  faq: "/faq",
  guidelines: "/guidelines",
  reportMisuse: "/report-misuse",
} as const;
