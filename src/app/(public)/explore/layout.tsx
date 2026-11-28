import type { Metadata } from "next";
import {
  SiteFooter,
  SiteHeader,
  SiteTabBar,
} from "@/components/layout/SiteChrome";
// @ts-ignore Next.js handles CSS imports at build time.
import "@/app/baladeye.css";

export const metadata: Metadata = {
  title: "Explore Reports",
  description:
    "Browse publicly approved infrastructure reports across Lebanon on an interactive map.",
};

/** The Explore pages use the BaladEye header/footer from the UI designs. */
export default function ReportsLayout({ children }: LayoutProps<"/explore">) {
  return (
    <div className="flex min-h-screen flex-col bg-[color:var(--bg)] text-[color:var(--ink)]">
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <SiteFooter />
      <SiteTabBar />
    </div>
  );
}
