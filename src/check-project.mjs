// Run from the project root (the folder with package.json):  node check-project.mjs
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const must = [
  "src/app/(public)/layout.tsx",
  "src/app/(public)/about/page.tsx",
  "src/app/(public)/faq/page.tsx",
  "src/app/(public)/contact/page.tsx",
  "src/app/(public)/privacy/page.tsx",
  "src/app/(public)/guidelines/page.tsx",
  "src/app/(public)/report-misuse/page.tsx",
  "src/app/(public)/how-it-works/page.tsx",
  "src/app/(public)/explore/page.tsx",
  "src/app/(public)/explore/[id]/page.tsx",
  "src/app/(auth)/forgot-password/page.tsx",
  "src/components/layout/PublicLayout.tsx",
  "src/components/info/InfoPage.tsx",
  "src/components/info/FaqList.tsx",
  "src/components/info/ContactForm.tsx",
  "src/components/info/MisuseForm.tsx",
  "src/components/explore/ExploreView.tsx",
  "src/components/maps/ReportsMap.tsx",
  "src/components/home/HeroMap.tsx",
  "src/components/auth/ForgotPasswordForm.tsx",
  "src/components/ui/Select.tsx",
  "src/lib/api/support.ts",
  "src/lib/validation/support.ts",
];

if (!existsSync("package.json")) console.log("!! No package.json here. Run this from the project root folder.\n");
console.log("Project folder:", process.cwd(), "\n");

if (existsSync("app")) console.log("!! There is an 'app' folder in the project root. Next.js uses it INSTEAD of src/app. Move its contents into src/app and delete it.\n");

let missing = 0;
for (const f of must) {
  const ok = existsSync(f);
  if (!ok) missing++;
  console.log((ok ? "OK       " : "MISSING  ") + f);
}

const tw = existsSync("tailwind.config.ts") ? readFileSync("tailwind.config.ts", "utf8") : "";
console.log("\n" + (tw.includes("waiting") ? "OK       tailwind.config.ts has the Waiting Confirmation colour" : "OUTDATED tailwind.config.ts (no 'waiting' colour)"));

const pub = "src/app/(public)";
if (existsSync(pub)) console.log("\nInside src/app/(public):", readdirSync(pub).join(", "));
else console.log("\n!! The folder src/app/(public) does not exist.");

console.log(missing ? `\n${missing} file(s) missing. Copy them from baladeye-frontend-complete.zip.` : "\nAll files are present. Delete the .next folder and restart npm run dev.");