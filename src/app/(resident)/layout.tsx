import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { RoleLayout } from "@/components/layout/RoleLayout";
import { ROLE_HOME } from "@/lib/navigation";
import { getSessionUser } from "@/server/auth/session";

/** Checked on the server: signed-out visitors and other roles never get resident pages. */
export default async function ResidentLayout({ children }: { children: ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "resident") redirect(ROLE_HOME[user.role]);
  return <RoleLayout role="resident">{children}</RoleLayout>;
}
