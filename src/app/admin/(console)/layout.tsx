import type { Metadata } from "next";
import { AdminShell } from "@/features/admin/components/AdminShell";
import { getAdminOverview } from "@/features/admin/data/admin.service";

export const metadata: Metadata = { title: "Admin | BaladEye" };

// Always read the database: never prerender or cache admin data.
export const dynamic = "force-dynamic";

/**
 * Admin console frame. Access is enforced on the SERVER: every admin.service read
 * redirects non-admins to /login. <AdminShell> also checks the browser session.
 */
export default async function ConsoleLayout({ children }: LayoutProps<"/admin">) {
  const o = await getAdminOverview();
  return (
    <AdminShell
      counts={{
        awaitingReview: o.awaitingReview,
        pendingEvidence: o.pendingEvidence,
        openFlags: o.openFlags,
        readyToAssign: o.approved,
        openMessages: o.openMessages,
      }}
    >
      {children}
    </AdminShell>
  );
}
