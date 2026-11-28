import type { Metadata } from "next";
import { AdminShell } from "@/features/admin/components/AdminShell";
import { getAdminOverview } from "@/features/admin/data/admin.service";

export const metadata: Metadata = { title: "Admin | BaladEye" };

/**
 * Admin console frame. Access is checked in <AdminShell> with the MAIN login
 * session (role "admin"). Replace with a server-side check when the backend
 * issues real httpOnly session cookies (TB-38).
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
      }}
    >
      {children}
    </AdminShell>
  );
}
