import { ExploreReports } from "@/features/reports/components/ExploreReports";
import { getPublicReports } from "@/features/reports/data/reports.service";

// Always read the database: never prerender or cache the list.
export const dynamic = "force-dynamic";

type SearchParams = Promise<{ report?: string | string[] }>;

/**
 * Public "Explore Reports" page: /reports
 * Works without login. Only publicly approved reports reach the browser.
 * Optional deep link: /reports?report=<id> opens that report on the map.
 */
export default async function ReportsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const [reports, { report }] = await Promise.all([
    getPublicReports(),
    searchParams,
  ]);
  const initialSelectedId = Array.isArray(report) ? report[0] : report;

  return (
    <ExploreReports reports={reports} initialSelectedId={initialSelectedId} />
  );
}
