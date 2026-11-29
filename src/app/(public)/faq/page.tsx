import type { Metadata } from "next";
import type { ReactNode } from "react";
import { FaqList } from "@/components/info/FaqList";
import { InfoPage } from "@/components/info/InfoPage";
// @ts-ignore Next.js handles CSS imports at build time.
import "@/app/baladeye.css";
import {
  SiteFooter,
  SiteHeader,
  SiteTabBar,
} from "@/components/layout/SiteChrome";


export const metadata: Metadata = { title: "FAQ" };

export default function  FaqPage({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-[color:var(--bg)] text-[color:var(--ink)]">
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <InfoPage title="Frequently asked questions" intro="Quick answers about reporting, reviews, statuses and privacy.">
      <FaqList />
    </InfoPage>
      <SiteFooter />
      <SiteTabBar />
    </div>
    
  );
}

