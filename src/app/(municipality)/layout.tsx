import type { ReactNode } from "react";
import { RoleLayout } from "@/components/layout/RoleLayout";
// @ts-ignore Next.js handles CSS imports at build time.
import "@/app/baladeye.css";

export default function MunicipalityLayout({ children }: { children: ReactNode }) {
  return <RoleLayout role="municipality">{children}</RoleLayout>;
}
