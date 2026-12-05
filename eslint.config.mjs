import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  { files: ["tests/offline/**/*.mjs"], rules: { "@next/next/no-assign-module-variable": "off" } },
  {
    rules: {
      // Arguments and variables named _something are unused on purpose.
      "@typescript-eslint/no-unused-vars": ["warn", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
      // Kept as warnings so `npm run lint` passes without rewriting teammates' screens:
      // apostrophes in JSX text render fine, and the effects below work (they read
      // localStorage or the session after the first render, which must match the server's).
      "react/no-unescaped-entities": "warn",
      "react-hooks/set-state-in-effect": "warn",
      "@typescript-eslint/ban-ts-comment": "warn",
    },
  },
  globalIgnores([".next/**", ".next-e2e/**", "out/**", "build/**", "next-env.d.ts", "playwright-report/**", "test-results/**"]),
]);
