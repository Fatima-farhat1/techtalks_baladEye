import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { InfoPage, InfoSection } from "@/components/info/InfoPage";
// @ts-ignore Next.js handles CSS imports at build time.
import "@/app/baladeye.css";
import {
  SiteFooter,
  SiteHeader,
  SiteTabBar,
} from "@/components/layout/SiteChrome";



export const metadata: Metadata = { title: "Community guidelines" };



export default function  GuidelinesPage({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-[color:var(--bg)] text-[color:var(--ink)]">
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <InfoPage title="Community guidelines" intro="BaladEye works when reports are honest, clear and respectful. These rules help moderators keep the map useful for everyone.">
      <InfoSection title="Write a good report">
        <ul>
          <li>Report real problems that you have seen yourself.</li>
          <li>One issue per report, in the closest category.</li>
          <li>Take the photo in daylight from a few steps back, with something for scale.</li>
          <li>Pin the exact spot and describe the lane, landmarks and how long it has been there.</li>
          <li>Check nearby reports first so you don't create a duplicate.</li>
        </ul>
      </InfoSection>

      <InfoSection title="Protect people's privacy">
        <ul>
          <li>Don't include faces, licence plates or house numbers in photos.</li>
          <li>Don't write names, phone numbers or other personal details in descriptions.</li>
        </ul>
      </InfoSection>

      <InfoSection title="Not allowed">
        <ul>
          <li>Fake, misleading or spam reports, or a wrong location on purpose.</li>
          <li>Abusive, hateful or offensive content.</li>
          <li>Using BaladEye to harass a person, business or institution.</li>
          <li>Reports about emergencies. If someone is in danger call <strong>112</strong> or <strong>175</strong> (Civil Defense).</li>
        </ul>
      </InfoSection>

      <InfoSection title="What moderators do">
        <p>Moderators check each report for duplicates, spam and a clear photo. They approve it, which makes it public, or reject it and write the reason. Reports that break these guidelines may be rejected or removed.</p>
      </InfoSection>

      <InfoSection title="See something wrong?">
        <p>If a report or an account breaks these rules, tell us on the <Link href="/report-misuse">Report misuse</Link> page.</p>
      </InfoSection>
    </InfoPage>
      <SiteFooter />
      <SiteTabBar />
    </div>
    
  );
}

