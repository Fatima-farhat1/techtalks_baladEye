/**
 * Started by Playwright's `webServer`. Playwright boots the web server before any
 * global setup, so this one script owns both: in-memory MongoDB first, then
 * `next build` and `next start`.
 *
 * Set E2E_SKIP_BUILD=1 to reuse the last build while iterating on specs.
 * `--build-only` just builds (useful when the first build is slow).
 */
import { spawn, type ChildProcess } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import { E2E } from "./env";
import { loadEnvConfig } from "@next/env";
import { startFakeDeepl } from "./helpers/fake-deepl";
import { startFakeGoogle } from "./helpers/fake-google";

const nextBin = require.resolve("next/dist/bin/next");
if (process.env.E2E_MAPS_LIVE === "1") loadEnvConfig(process.cwd());

// Process env wins over .env.local, so these override any developer settings.
const env: NodeJS.ProcessEnv = {
  ...process.env,
  NODE_ENV: "production",
  NEXT_DIST_DIR: E2E.distDir,
  MONGODB_URI: E2E.mongoUri,
  NEXT_PUBLIC_API_URL: "",
  NEXT_PUBLIC_USE_MOCKS: "true",
  NEXT_PUBLIC_MUNICIPALITY_MOCKS: process.env.E2E_MUNICIPALITY_REAL === "1" ? "false" : "true",
  NEXT_PUBLIC_GEOAPIFY_KEY: process.env.E2E_MAPS_LIVE === "1" ? process.env.NEXT_PUBLIC_GEOAPIFY_KEY : "",
  NEXT_TELEMETRY_DISABLED: "1",
  PUBLIC_CACHE_SECONDS: "0", // tests read their own writes at once
  DEEPL_API_KEY: "e2e-fake-key:fx",
  DEEPL_API_URL: `${E2E.deeplUrl}/v2/translate`,
  TRANSLATE_DAILY_CHARS: String(E2E.translateDailyChars),
  AUTH_SECRET: E2E.sessionSecret,
  GOOGLE_CLIENT_ID: "e2e-google-client",
  GOOGLE_CLIENT_SECRET: "e2e-google-secret",
  GOOGLE_ISSUER: `${E2E.googleUrl}/`,
};

/** `process.execPath` instead of npx.cmd, which Node refuses to spawn without a shell on Windows. */
const next = (...args: string[]) => spawn(process.execPath, [nextBin, ...args, ...(args[0] === "build" && process.env.E2E_WEBPACK === "1" ? ["--webpack"] : [])], { env, stdio: "inherit" });

/**
 * Prefer a mongod already installed on this computer (the download is several hundred MB).
 * MONGOMS_SYSTEM_BINARY overrides; with neither, mongodb-memory-server downloads one.
 */
function installedMongod(): string | undefined {
  if (process.env.MONGOMS_SYSTEM_BINARY) return process.env.MONGOMS_SYSTEM_BINARY;
  const root = path.join(process.env.ProgramFiles ?? "C:/Program Files", "MongoDB", "Server");
  if (process.platform !== "win32" || !existsSync(root)) return undefined;
  return readdirSync(root)
    .sort((a, b) => Number.parseFloat(b) - Number.parseFloat(a))
    .map((version) => path.join(root, version, "bin", "mongod.exe"))
    .find((file) => existsSync(file));
}

const exited = (child: ChildProcess) =>
  new Promise<number>((resolve) => child.on("exit", (code) => resolve(code ?? 1)));

async function main() {
  if (process.argv.includes("--build-only")) process.exit(await exited(next("build")));

  // A separate temporary server on its own port: an installed MongoDB service is not touched.
  const mongo = await MongoMemoryReplSet.create({
    instanceOpts: [{ port: E2E.mongoPort }],
    replSet: { count: 1, storageEngine: "wiredTiger", ip: "127.0.0.1" },
    binary: { systemBinary: installedMongod() },
  });
  if (!mongo.getUri().includes(`:${E2E.mongoPort}`)) {
    await mongo.stop();
    throw new Error(`Port ${E2E.mongoPort} is busy. Stop the process using it and run the tests again.`);
  }

  const deepl = await startFakeDeepl(E2E.deeplPort);
  const google = await startFakeGoogle(E2E.googlePort);

  if (process.env.E2E_SKIP_BUILD !== "1") {
    const code = await exited(next("build"));
    if (code !== 0) {
      await mongo.stop();
      process.exit(code);
    }
  }

  const server = next("start", "-p", String(E2E.appPort));
  const stop = async () => {
    server.kill();
    deepl.close();
    google.close();
    await mongo.stop();
    process.exit(0);
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);

  const code = await exited(server);
  await mongo.stop();
  process.exit(code);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
