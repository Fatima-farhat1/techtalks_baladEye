/**
 * npm run seed                                 demo accounts (they own demo data; nobody can sign in as them)
 * npm run seed -- --admin you@gmail.com        also make this Google account an admin
 * npm run seed -- --demo                       plus demo reports (empty database)
 * npm run seed -- --demo --reset               wipe everything first, then demo data
 * Every run also removes passwords left from the old (pre-Google) password system.
 */
import { loadEnvConfig } from "@next/env";
import mongoose from "mongoose";
import { seedDatabase } from "../src/server/seed/seed";

function option(name: string) {
  const at = process.argv.indexOf(name);
  return at >= 0 ? process.argv[at + 1] : undefined;
}

async function main() {
  loadEnvConfig(process.cwd(), true);
  const admin = option("--admin");
  if (process.argv.includes("--admin") && !admin) throw new Error("Give the admin's Google email: --admin you@gmail.com");

  const { accounts } = await seedDatabase({
    demo: process.argv.includes("--demo"),
    reset: process.argv.includes("--reset"),
    admin,
  });
  console.log(`Seeded:\n  ${accounts.join("\n  ")}`);
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
