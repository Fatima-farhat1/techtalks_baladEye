// Runs Playwright with the real municipality client (needed by the lifecycle spec), without
// shell-specific environment syntax: node tests/e2e/run-real-municipality.mjs report-lifecycle
import { spawnSync } from "node:child_process";
const cli = new URL("../../node_modules/@playwright/test/cli.js", import.meta.url);
const run = spawnSync(process.execPath, [cli.pathname.replace(/^\/([A-Za-z]:)/, "$1"), "test", ...process.argv.slice(2)], {
  stdio: "inherit",
  env: { ...process.env, E2E_MUNICIPALITY_REAL: "1" },
});
process.exit(run.status ?? 1);
