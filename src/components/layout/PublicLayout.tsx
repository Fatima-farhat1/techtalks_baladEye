"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Button, Modal } from "@/components/ui";
import { clearSession, getSession } from "@/lib/session";
import type { User } from "@/types";
import { SiteShell } from "./SiteShell";

const ROLE_LABEL = { resident: "Resident", municipality: "Municipality", admin: "Admin" } as const;

/** Navbar + footer for pages anyone can open. Shows the logged-in navbar when a (mock) session exists. */
export function PublicLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [confirmLogout, setConfirmLogout] = useState(false);
  useEffect(() => setUser(getSession()), []);

  return (
    <>
      <SiteShell
        role={user?.role ?? "guest"}
        user={user ? { name: user.fullName, subtitle: `${ROLE_LABEL[user.role]} · ${user.district ?? "Lebanon"}` } : null}
        onLogout={() => setConfirmLogout(true)}
      >
        {children}
      </SiteShell>
      <Modal
        open={confirmLogout} onClose={() => setConfirmLogout(false)} size="sm"
        title="Log out of BaladEye?" description="You'll need to log in again to submit or track reports."
        footer={<><Button variant="outline" onClick={() => setConfirmLogout(false)}>Cancel</Button><Button variant="secondary" onClick={() => { clearSession(); setUser(null); setConfirmLogout(false); router.push("/login"); }}>Logout</Button></>}
      />
    </>
  );
}
