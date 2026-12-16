/**
 * npm run reports:add                                  add the starter reports (with photos) to the database
 *                                                      in MONGODB_URI, shared among the resident accounts
 * npm run reports:add -- --reporter you@gmail.com      file them all under this account (repeat for more)
 * Safe to run again: reports already there (same title) are skipped. PowerShell: npm.cmd, else options are dropped.
 */
import { loadEnvConfig } from "@next/env";
import mongoose from "mongoose";
import { addReports } from "../src/server/seed/add-reports";

async function main() {
  loadEnvConfig(process.cwd(), true);
  const reporters = process.argv.flatMap((arg, i, all) => (arg === "--reporter" && all[i + 1] ? [all[i + 1]] : []));
  if (process.argv.includes("--reporter") && !reporters.length) throw new Error("Give an email: --reporter you@gmail.com");

  const { added, skipped } = await addReports({ reporters: reporters.length ? reporters : undefined });
  console.log(`Added ${added.length} reports${skipped ? `, skipped ${skipped} already there` : ""}:\n  ${added.join("\n  ")}`);
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
