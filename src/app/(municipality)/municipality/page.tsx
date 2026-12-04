"use client";

import { AssignedReports } from "@/components/municipality/AssignedReports";
import { getAssignedReports } from "@/lib/api/municipality";
import { useAsync } from "@/lib/hooks/useAsync";
import { T } from "@/lib/i18n/T";

export default function MunicipalityDashboardPage() {
  const { data, loading, error, reload } = useAsync(getAssignedReports);
  return (
    <div className="container-page py-8">
      <h1 className="text-h1"><T>{"Assigned reports"}</T></h1>
      <p className="mb-6 mt-1 text-body font-normal text-muted"><T>{"Approved reports assigned to your municipality."}</T></p>
      <AssignedReports reports={data} loading={loading} error={error} onRetry={reload} />
    </div>
  );
}
