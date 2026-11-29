/** Fixed settings for the end-to-end run. Tests never touch a real database. */
export const E2E = {
  appPort: 3417,
  baseURL: "http://localhost:3417",
  mongoPort: 27427,
  mongoUri: "mongodb://127.0.0.1:27427/baladeye_e2e",
  sessionSecret: "e2e-only-session-secret-not-for-production",
  /** Separate build folder, so tests don't disturb a running `npm run dev`. */
  distDir: ".next-e2e",
} as const;
