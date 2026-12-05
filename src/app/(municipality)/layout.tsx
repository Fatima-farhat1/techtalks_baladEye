import type { ReactNode } from "react";
import { RoleLayout } from "@/components/layout/RoleLayout";
import { requirePageRole } from "@/server/auth/page-guard";
import "@/app/baladeye.css";

/** Checked on the server, like the resident pages: no municipality page is sent to anyone else. */
export default async function MunicipalityLayout({ children }: { children: ReactNode }) {
  await requirePageRole("municipality");
  return <RoleLayout role="municipality">{children}</RoleLayout>;
}
