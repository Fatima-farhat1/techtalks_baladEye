import type { ReactNode } from "react";
import { RoleLayout } from "@/components/layout/RoleLayout";

export default function ResidentLayout({ children }: { children: ReactNode }) {
  return <RoleLayout role="resident">{children}</RoleLayout>;
}
