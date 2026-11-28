"use client";

import Link from "next/link";
import { ReportsMap } from "@/components/maps/ReportsMap";
import { Skeleton } from "@/components/ui";
import { getPublicReports } from "@/lib/api/reports";
import { useAsync } from "@/lib/hooks/useAsync";

/** Small live preview of the public reports. Click it to open the full map. */
export function HeroMap() {
  const { data, loading } = useAsync(getPublicReports);
  if (loading || !data) return <Skeleton className="h-72 w-full rounded-2xl lg:h-[420px]" />;
  return (
    <Link href="/explore" aria-label="Open the full map of reports" className="block overflow-hidden rounded-2xl border border-line shadow-sm">
      <ReportsMap reports={data} compact className="h-72 rounded-none lg:h-[420px]" />
    </Link>
  );
}
