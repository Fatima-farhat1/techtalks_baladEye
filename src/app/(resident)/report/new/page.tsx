import type { Metadata } from "next";
import { ReportForm } from "@/components/reports/ReportForm";

export const metadata: Metadata = { title: "Report an Issue" };

export default function NewReportPage() {
  return <ReportForm />;
}
