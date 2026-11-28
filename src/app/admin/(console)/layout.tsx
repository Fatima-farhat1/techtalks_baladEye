import type { Metadata } from "next";
import { AdminShell } from "@/features/admin/components/AdminShell";
import { requireAdmin } from "@/features/admin/auth";
import { getAdminOverview } from "@/features/admin/data/admin.service";

export const metadata: Metadata = { title: "Admin | BaladEye" };

/** Guard: everything under /admin except /admin/login needs a signed-in admin. */
export default async function ConsoleLayout({ children }: LayoutProps<"/admin">) {
  const session = await requireAdmin();
  const o = await getAdminOverview();
  return (
    <AdminShell
      session={session}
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
