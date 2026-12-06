"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { BackButton, Button, Modal, Spinner } from "@/components/ui";
import { loginPath, ROLE_HOME } from "@/lib/navigation";
import { clearSession, fetchCurrentUser } from "@/lib/session";
import type { Role, User } from "@/types";
import { MunicipalityShell } from "./MunicipalityShell";
import { SiteShell } from "./SiteShell";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { T, displayName } from "@/lib/i18n/T";

const ROLE_LABEL: Record<Exclude<Role, "guest">, string> = { resident: "Resident", municipality: "Municipality", admin: "Admin" };
const UserContext = createContext<User | null>(null);

export function useCurrentUser() {
  const user = useContext(UserContext);
  if (!user) throw new Error("useCurrentUser must be used inside RoleLayout");
  return user;
}

/**
 * Layout for a role. The signed-in user comes from the server (GET /api/auth/me), so an
 * expired cookie or a forged browser copy shows nothing. Resident and municipality pages are also checked
 * on the server ((resident)/layout.tsx), and every API call checks the role again.
 */
export function RoleLayout({ role, children }: { role: Exclude<Role, "guest">; children: ReactNode }) {
  const { t, lang } = useLanguage();
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<User | null>(null);
  const [confirmLogout, setConfirmLogout] = useState(false);

  useEffect(() => {
    let active = true;
    fetchCurrentUser().then((session) => {
      if (!active) return;
      if (!session) router.replace(loginPath(window.location.pathname + window.location.search));
      else if (session.role !== role && !(role === "resident" && session.role === "admin")) router.replace(ROLE_HOME[session.role]);
      else setUser(session);
    });
    return () => { active = false; };
  }, [role, router]);

  if (!user) {
    return <div className="grid min-h-screen place-items-center"><Spinner label={t("Loading")} className="size-6" /></div>;
  }

  function logout() {
    clearSession();
    router.push("/login");
  }

  const profile = { name: displayName(user, lang), subtitle: `${t(ROLE_LABEL[user.role])} · ${t(user.district ?? "Lebanon")}` };

  return (
    <UserContext.Provider value={user}>
      {role === "municipality" ? (
        <MunicipalityShell user={profile} onLogout={() => setConfirmLogout(true)}>{children}</MunicipalityShell>
      ) : (
        <SiteShell role={user.role === "admin" ? "admin" : role} user={profile} onLogout={() => setConfirmLogout(true)}>
          {pathname !== ROLE_HOME[role] && (
            <div className="container-page pt-4"><BackButton fallback={ROLE_HOME[role]} className="-ml-2" /></div>
          )}
          {children}
        </SiteShell>
      )}
      <Modal
        open={confirmLogout} onClose={() => setConfirmLogout(false)} size="sm"
        title={t("Log out of BaladEye?")} description={t("You'll need to log in again to submit or track reports.")}
        footer={<><Button variant="outline" onClick={() => setConfirmLogout(false)}><T>{"Cancel"}</T></Button><Button variant="secondary" onClick={logout}><T>{"Logout"}</T></Button></>}
      />
    </UserContext.Provider>
  );
}
