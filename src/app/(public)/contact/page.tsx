import type { Metadata } from "next";
import { ContactForm } from "@/components/info/ContactForm";
import type { ReactNode } from "react";
import { InfoPage } from "@/components/info/InfoPage";
// @ts-ignore Next.js handles CSS imports at build time.
import "@/app/baladeye.css";
import {
  SiteFooter,
  SiteHeader,
  SiteTabBar,
} from "@/components/layout/SiteChrome";


export const metadata: Metadata = { title: "Contact" };



export default function  ContactPage ({ children }: { children: ReactNode }) {
   const email = process.env.NEXT_PUBLIC_CONTACT_EMAIL;
  return (
    <div className="flex min-h-screen flex-col bg-[color:var(--bg)] text-[color:var(--ink)]">
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <InfoPage title="Contact us" intro="Questions, bugs or ideas? Send us a message. For problems with a specific report, include its ID, for example BE-1482.">
      <div className="mt-8 space-y-5">
        <ContactForm />
        {email && <p className="text-sm font-normal text-muted">You can also write to <a className="font-semibold text-link hover:underline" href={`mailto:${email}`}>{email}</a>.</p>}
        <p className="rounded-xl bg-line/50 p-4 text-small font-normal text-muted">In an emergency do not use this form. Call <strong className="text-ink">112</strong> or <strong className="text-ink">175</strong> (Civil Defense).</p>
      </div>
    </InfoPage>
      <SiteFooter />
      <SiteTabBar />
    </div>
    
  );
}
