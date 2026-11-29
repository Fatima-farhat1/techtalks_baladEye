import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { InfoPage } from "@/components/info/InfoPage";
import { MisuseForm } from "@/components/info/MisuseForm";
// @ts-ignore Next.js handles CSS imports at build time.
import "@/app/baladeye.css";
import {
  SiteFooter,
  SiteHeader,
  SiteTabBar,
} from "@/components/layout/SiteChrome";


export const metadata: Metadata = { title: "Report misuse" };


export default function  ReportMisusePage({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-[color:var(--bg)] text-[color:var(--ink)]">
      <SiteHeader />
      <main className="flex-1">{children}</main>
       <InfoPage title="Report misuse" intro="Tell us about spam, fake or duplicate reports, private information in photos, or abusive content. A moderator will look at it.">
      <MisuseForm />
      <p className="mt-6 text-sm font-normal text-muted">Not sure what counts? Read the <Link className="font-semibold text-link hover:underline" href="/guidelines">Community guidelines</Link>. In an emergency call <strong className="text-ink">112</strong> or <strong className="text-ink">175</strong>.</p>
    </InfoPage>
      <SiteFooter />
      <SiteTabBar />
    </div>
    
  );
}
