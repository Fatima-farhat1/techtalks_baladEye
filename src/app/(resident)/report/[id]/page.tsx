"use client";

import { useParams } from "next/navigation";
import { ReportDetails } from "@/components/reports/ReportDetails";
import { ErrorMessage, LoadingState } from "@/components/ui";
import { getReport } from "@/lib/api/reports";
import { useAsync } from "@/lib/hooks/useAsync";
import { useLanguage } from "@/lib/i18n/LanguageProvider";

export default function ReportDetailsPage() {
  const { t } = useLanguage();
  const { id } = useParams<{ id: string }>();
  const { data, loading, error, reload } = useAsync(() => getReport(id), [id]);

  if (loading) return <div className="container-page py-10"><LoadingState label={t("Loading report…")} rows={2} /></div>;
  if (error || !data) return <div className="container-page py-10"><ErrorMessage title={t("We couldn't load this report.")} message={error ?? undefined} onRetry={reload} /></div>;
  return <ReportDetails report={data} showRepairComparison backHref="/my-reports" backLabel="My Reports" />;
}
