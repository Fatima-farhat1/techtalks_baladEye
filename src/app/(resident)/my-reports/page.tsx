"use client";

import { MyReportsPanel } from "@/components/reports/MyReportsPanel";
import { useAsync } from "@/lib/hooks/useAsync";
import { getMyReports } from "@/lib/api/reports";

export default function MyReportsPage() {
  const { data, loading, error, reload } = useAsync(getMyReports);
  return (
    <div className="container-page py-8">
      <h1 className="mb-6 text-h1">My Reports</h1>
      <MyReportsPanel reports={data} loading={loading} error={error} onRetry={reload} />
    </div>
  );
}
