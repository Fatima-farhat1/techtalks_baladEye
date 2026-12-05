"use client";

import { useParams } from "next/navigation";
import { ProgressUpdate } from "@/components/municipality/ProgressUpdate";
import { RepairEvidence } from "@/components/municipality/RepairEvidence";
import { ReportDetails } from "@/components/reports/ReportDetails";
import { ErrorMessage, LoadingState } from "@/components/ui";
import { getAssignedReport, USE_SAMPLE_DATA } from "@/lib/api/municipality";
import { useAsync } from "@/lib/hooks/useAsync";

export default function AssignedReportPage() {
  const { id } = useParams<{ id: string }>();
  const { data, loading, error, reload, setData } = useAsync(() => getAssignedReport(id), [id]);

  if (loading) return <div className="container-page py-10"><LoadingState label="Loading report…" rows={2} /></div>;
  if (error || !data) return <div className="container-page py-10"><ErrorMessage title="We couldn't load this report." message={error ?? undefined} onRetry={reload} /></div>;

  return (
    <ReportDetails report={data} backHref="/municipality" backLabel="Assigned reports" sample={USE_SAMPLE_DATA}>
      <ProgressUpdate report={data} onUpdated={setData} />
      <RepairEvidence report={data} onUpdated={setData} />
    </ReportDetails>
  );
}
