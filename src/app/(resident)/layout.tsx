import type { ReactNode } from "react";
import { RoleLayout } from "@/components/layout/RoleLayout";
import { requirePageRole } from "@/server/auth/page-guard";

/** Checked on the server: signed-out visitors and other roles never get resident pages. */
export default async function ResidentLayout({ children }: { children: ReactNode }) {
  await requirePageRole("resident");
  return <RoleLayout role="resident">{children}</RoleLayout>;
}
