/** Fixed settings for the end-to-end run. Tests never touch a real database. */
export const E2E = {
  appPort: 3417,
  baseURL: "http://localhost:3417",
  mongoPort: 27427,
  mongoUri: "mongodb://127.0.0.1:27427/baladeye_e2e",
  sessionSecret: "e2e-only-session-secret-not-for-production",
  /** Separate build folder, so tests don't disturb a running `npm run dev`. */
  distDir: ".next-e2e",
  /** helpers/fake-deepl.ts: the app's DEEPL_API_URL points here. */
  deeplPort: 3418,
  deeplUrl: "http://127.0.0.1:3418",
  /** Small, so the per-visitor translation allowance is easy to test. */
  translateDailyChars: 400,
  /** helpers/fake-mail.ts: SMTP for the app, HTTP for the tests to read what was sent. */
  smtpPort: 2526,
  mailUrl: "http://127.0.0.1:3419",
  mailHttpPort: 3419,
} as const;
