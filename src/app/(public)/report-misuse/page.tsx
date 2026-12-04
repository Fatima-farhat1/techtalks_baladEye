import type { Metadata } from "next";
import Link from "next/link";
import { InfoPage } from "@/components/info/InfoPage";
import { MisuseForm } from "@/components/info/MisuseForm";
import "@/app/baladeye.css";
import {
  SiteFooter,
  SiteHeader,
  SiteTabBar,
} from "@/components/layout/SiteChrome";
import { T, Trans } from "@/lib/i18n/T";


export const metadata: Metadata = { title: "Report misuse" };


export default function  ReportMisusePage() {
  return (
    <div className="flex min-h-screen flex-col bg-[color:var(--bg)] text-[color:var(--ink)]">
      <SiteHeader />
      <main className="flex-1" />
       <InfoPage title="Report misuse" intro="Tell us about spam, fake or duplicate reports, private information in photos, or abusive content. A moderator will look at it.">
      <MisuseForm />
      <p className="mt-6 text-sm font-normal text-muted"><Trans text="Not sure what counts? Read the {guidelines}. In an emergency call {a} or {b}." parts={{ guidelines: <Link className="font-semibold text-link hover:underline" href="/guidelines"><T>{"Community guidelines"}</T></Link>, a: <strong className="text-ink">112</strong>, b: <strong className="text-ink">175</strong> }} /></p>
    </InfoPage>
      <SiteFooter />
      <SiteTabBar />
    </div>
    
  );
}
