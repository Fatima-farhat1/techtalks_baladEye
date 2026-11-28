"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Button, Modal, Spinner } from "@/components/ui";
import { ROLE_HOME } from "@/lib/navigation";
import { clearSession, getSession } from "@/lib/session";
import type { Role, User } from "@/types";
import { SiteShell } from "./SiteShell";

const ROLE_LABEL: Record<Exclude<Role, "guest">, string> = { resident: "Resident", municipality: "Municipality", admin: "Admin" };
const UserContext = createContext<User | null>(null);

export function useCurrentUser() {
  const user = useContext(UserContext);
  if (!user) throw new Error("useCurrentUser must be used inside RoleLayout");
  return user;
}

/**
 * Layout for a role. This only routes the UI based on the MOCK session:
 * it is NOT authorization. The backend must enforce access on every API call.
 */
export function RoleLayout({ role, children }: { role: Exclude<Role, "guest">; children: ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [confirmLogout, setConfirmLogout] = useState(false);

  useEffect(() => {
    const session = getSession();
    if (!session) router.replace("/login");
    else if (session.role !== role) router.replace(ROLE_HOME[session.role]);
    else setUser(session);
  }, [role, router]);

  if (!user) {
    return <div className="grid min-h-screen place-items-center"><Spinner label="Loading" className="size-6" /></div>;
  }

  function logout() {
    clearSession();
    router.push("/login");
  }

  return (
    <UserContext.Provider value={user}>
      <SiteShell
        role={role}
        user={{ name: user.fullName, subtitle: `${ROLE_LABEL[role]} · ${user.district ?? "Lebanon"}` }}
        onLogout={() => setConfirmLogout(true)}
      >
        {children}
      </SiteShell>
      <Modal
        open={confirmLogout} onClose={() => setConfirmLogout(false)} size="sm"
        title="Log out of BaladEye?" description="You'll need to log in again to submit or track reports."
        footer={<><Button variant="outline" onClick={() => setConfirmLogout(false)}>Cancel</Button><Button variant="secondary" onClick={logout}>Logout</Button></>}
      />
    </UserContext.Provider>
  );
}
