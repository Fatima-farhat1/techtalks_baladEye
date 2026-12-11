import { CategoryIcon } from "@/components/ui";
import { cn } from "@/lib/utils";
import { sized } from "@/lib/photo";
import type { Report } from "@/types";

export function ReportThumb({ report, className }: { report: Pick<Report, "photoUrl" | "category">; className?: string }) {
  return (
    <div className={cn("shrink-0 overflow-hidden rounded-lg bg-paper", className)}>
      {report.photoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={sized(report.photoUrl, 960)} alt="" loading="lazy" decoding="async" className="size-full object-cover" />
      ) : (
        <div className="flex size-full items-center justify-center bg-line/40"><CategoryIcon category={report.category} size="lg" /></div>
      )}
    </div>
  );
}
