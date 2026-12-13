/** The code base lints without errors or warnings. */
import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";

test("ESLint reports no errors or warnings", () => {
  test.setTimeout(300_000);
  const lint = () => execFileSync(process.execPath, ["node_modules/eslint/bin/eslint.js", ".", "--max-warnings", "0"], { encoding: "utf8" });
  expect(lint).not.toThrow();
});
