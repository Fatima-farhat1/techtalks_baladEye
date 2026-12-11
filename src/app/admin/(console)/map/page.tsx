import type { Metadata } from "next";
import { ExploreReports } from "@/features/reports/components/ExploreReports";
import { getPublicReportsFresh } from "@/features/reports/data/reports.service";

export const metadata: Metadata = { title: "Map view | BaladEye" };

// Reads the database on every request: never prerender at build time.
export const dynamic = "force-dynamic";

/** Admin-console version of the public map: same data, no public header/login. */
export default async function AdminMapPage() {
  const reports = await getPublicReportsFresh();
  return (
    <div className="-mx-4 -mt-6 -mb-16 sm:-mx-6">
      <ExploreReports reports={reports} detailsBase="/admin/reviews" />
    </div>
  );
}
