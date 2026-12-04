import { HomeHero } from "@/components/home/HomeHero";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { getPublicReports } from "@/features/reports/data/reports.service";
// @ts-ignore Next.js handles CSS imports at build time.
import "@/app/baladeye.css";

// Reads the database on every request: never prerender at build time.
export const dynamic = "force-dynamic";

export default async function HomePage() {
  // Same data (and same privacy filter) as the Explore Reports map.
  const reports = await getPublicReports();
  return (
    <PublicLayout>
      <HomeHero reports={reports} />
    </PublicLayout>
  );
}
