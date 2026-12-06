import type { ReactNode } from "react";
import { RoleLayout } from "@/components/layout/RoleLayout";
import { requirePageRole } from "@/server/auth/page-guard";

/** Checked on the server: signed-out visitors and municipality accounts never get resident pages (admins do). */
export default async function ResidentLayout({ children }: { children: ReactNode }) {
  await requirePageRole("resident", "admin");
  return <RoleLayout role="resident">{children}</RoleLayout>;
}
