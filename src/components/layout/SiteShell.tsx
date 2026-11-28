import type { ReactNode } from "react";
import type { Role } from "@/types";
import { Navbar } from "./Navbar";
import { Footer } from "./Footer";

interface SiteShellProps {
  children: ReactNode;
  role?: Role;
  user?: { name: string; subtitle?: string } | null;
  onLogout?: () => void;
}

export function SiteShell({ children, role, user, onLogout }: SiteShellProps) {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar role={role} user={user} onLogout={onLogout} />
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  );
}
