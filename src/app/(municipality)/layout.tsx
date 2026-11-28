import type { ReactNode } from "react";
import { RoleLayout } from "@/components/layout/RoleLayout";

export default function MunicipalityLayout({ children }: { children: ReactNode }) {
  return <RoleLayout role="municipality">{children}</RoleLayout>;
}
