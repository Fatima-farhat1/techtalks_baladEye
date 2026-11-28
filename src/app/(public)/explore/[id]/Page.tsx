"use client";

import { useParams } from "next/navigation";
import { ReportDetails } from "@/components/reports/ReportDetails";
import { ErrorMessage, LoadingState } from "@/components/ui";
import { getPublicReport } from "@/lib/api/reports";
import { useAsync } from "@/lib/hooks/useAsync";

export default function PublicReportPage() {
  const { id } = useParams<{ id: string }>();
  const { data, loading, error, reload } = useAsync(() => getPublicReport(id), [id]);

  if (loading) return <div className="container-page py-10"><LoadingState label="Loading report…" rows={2} /></div>;
  if (error || !data) return <div className="container-page py-10"><ErrorMessage title="We couldn't load this report." message={error ?? undefined} onRetry={reload} /></div>;
  return <ReportDetails report={data} backHref="/explore" backLabel="Explore Reports" />;
}
