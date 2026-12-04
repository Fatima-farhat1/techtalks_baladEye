import type { Metadata } from "next";
import { ExploreReports } from "@/features/reports/components/ExploreReports";
import { getPublicReports } from "@/features/reports/data/reports.service";

export const metadata: Metadata = { title: "Map view" };

// Reads the database on every request: never prerender at build time.
export const dynamic = "force-dynamic";

/** Map inside the municipality shell (no public header/login). */
export default async function MunicipalityMapPage() {
  const reports = await getPublicReports();
  return <ExploreReports reports={reports} detailsBase="/explore" />;
}
