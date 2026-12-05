import type { Metadata } from "next";
import { Trans } from "@/lib/i18n/T";
import { ContactForm } from "@/components/info/ContactForm";
import { InfoPage } from "@/components/info/InfoPage";
import "@/app/baladeye.css";
import {
  SiteFooter,
  SiteHeader,
  SiteTabBar,
} from "@/components/layout/SiteChrome";


export const metadata: Metadata = { title: "Contact" };



export default function  ContactPage () {
   const email = process.env.NEXT_PUBLIC_CONTACT_EMAIL;
  return (
    <div className="flex min-h-screen flex-col bg-[color:var(--bg)] text-[color:var(--ink)]">
      <SiteHeader />
      <main className="flex-1" />
      <InfoPage title="Contact us" intro="Questions, bugs or ideas? Send us a message. For problems with a specific report, include its ID, for example BE-1482.">
      <div className="mt-8 space-y-5">
        <ContactForm />
        {email && <p className="text-sm font-normal text-muted"><Trans text="You can also write to {email}." parts={{ email: <a className="font-semibold text-link hover:underline" href={`mailto:${email}`}>{email}</a> }} /></p>}
        <p className="rounded-xl bg-line/50 p-4 text-small font-normal text-muted"><Trans text="In an emergency do not use this form. Call {a} or {b} (Civil Defense)." parts={{ a: <strong className="text-ink">112</strong>, b: <strong className="text-ink">175</strong> }} /></p>
      </div>
    </InfoPage>
      <SiteFooter />
      <SiteTabBar />
    </div>
    
  );
}
