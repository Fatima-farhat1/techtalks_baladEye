"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Button, Modal } from "@/components/ui";
import { clearSession, fetchCurrentUser, getSession } from "@/lib/session";
import type { User } from "@/types";
import { SiteShell } from "./SiteShell";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { T, displayName } from "@/lib/i18n/T";

const ROLE_LABEL = { resident: "Resident", municipality: "Municipality", admin: "Admin" } as const;

/** Navbar + footer for pages anyone can open. Shows the logged-in navbar when the server confirms a session. */
export function PublicLayout({ children }: { children: ReactNode }) {
  const { t, lang } = useLanguage();
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [confirmLogout, setConfirmLogout] = useState(false);
  useEffect(() => {
    // Show the browser copy at once, then confirm it with the server (it may have expired).
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser storage: read after hydration so server and client HTML match
    setUser(getSession());
    let active = true;
    fetchCurrentUser().then((u) => active && setUser(u));
    return () => { active = false; };
  }, []);

  return (
    <>
      <SiteShell
        role={user?.role ?? "guest"}
        user={user ? { name: displayName(user, lang), subtitle: `${t(ROLE_LABEL[user.role])} · ${t(user.district ?? "Lebanon")}` } : null}
        onLogout={() => setConfirmLogout(true)}
      >
        {children}
      </SiteShell>
      <Modal
        open={confirmLogout} onClose={() => setConfirmLogout(false)} size="sm"
        title={t("Log out of BaladEye?")} description={t("You'll need to log in again to submit or track reports.")}
        footer={<><Button variant="outline" onClick={() => setConfirmLogout(false)}><T>{"Cancel"}</T></Button><Button variant="secondary" onClick={() => { clearSession(); setUser(null); setConfirmLogout(false); router.push("/login"); }}><T>{"Logout"}</T></Button></>}
      />
    </>
  );
}
