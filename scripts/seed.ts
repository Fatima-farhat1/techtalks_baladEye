/**
 * npm run seed                      staff accounts only
 * npm run seed -- --demo            plus demo reports (empty database)
 * npm run seed -- --demo --reset    wipe everything first, then demo data
 */
import { loadEnvConfig } from "@next/env";
import mongoose from "mongoose";
import { seedDatabase } from "../src/server/seed/seed";

async function main() {
  loadEnvConfig(process.cwd(), true);
  const uri = process.env.MONGODB_URI ?? "";
  const local = /^mongodb:\/\/(localhost|127\.0\.0\.1)[:/]/.test(uri);
  const password = process.env.SEED_PASSWORD || (local ? "password1" : "");
  if (password.length < 8) {
    throw new Error("Set SEED_PASSWORD (8+ characters) before seeding a database that is not on this computer.");
  }

  const { accounts } = await seedDatabase({
    password,
    demo: process.argv.includes("--demo"),
    reset: process.argv.includes("--reset"),
  });
  console.log(`Seeded:\n  ${accounts.join("\n  ")}`);
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
