import type { Metadata } from "next";
import Link from "next/link";
import { InfoPage, InfoSection } from "@/components/info/InfoPage";
import "@/app/baladeye.css";
import {
  SiteFooter,
  SiteHeader,
  SiteTabBar,
} from "@/components/layout/SiteChrome";
import { T, Trans } from "@/lib/i18n/T";



export const metadata: Metadata = { title: "Community guidelines" };



export default function  GuidelinesPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[color:var(--bg)] text-[color:var(--ink)]">
      <SiteHeader />
      <main className="flex-1" />
      <InfoPage title="Community guidelines" intro="BaladEye works when reports are honest, clear and respectful. These rules help moderators keep the map useful for everyone.">
      <InfoSection title="Write a good report">
        <ul>
          <li><T>{"Report real problems that you have seen yourself."}</T></li>
          <li><T>{"One issue per report, in the closest category."}</T></li>
          <li><T>{"Take the photo in daylight from a few steps back, with something for scale."}</T></li>
          <li><T>{"Pin the exact spot and describe the lane, landmarks and how long it has been there."}</T></li>
          <li><T>{"Check nearby reports first so you don't create a duplicate."}</T></li>
        </ul>
      </InfoSection>

      <InfoSection title="Protect people's privacy">
        <ul>
          <li><T>{"Don't include faces, licence plates or house numbers in photos."}</T></li>
          <li><T>{"Don't write names, phone numbers or other personal details in descriptions."}</T></li>
        </ul>
      </InfoSection>

      <InfoSection title="Not allowed">
        <ul>
          <li><T>{"Fake, misleading or spam reports, or a wrong location on purpose."}</T></li>
          <li><T>{"Abusive, hateful or offensive content."}</T></li>
          <li><T>{"Using BaladEye to harass a person, business or institution."}</T></li>
          <li><Trans text="Reports about emergencies. If someone is in danger call {a} or {b} (Civil Defense)." parts={{ a: <strong>112</strong>, b: <strong>175</strong> }} /></li>
        </ul>
      </InfoSection>

      <InfoSection title="What moderators do">
        <p><T>{"Moderators check each report for duplicates, spam and a clear photo. They approve it, which makes it public, or reject it and write the reason. Reports that break these guidelines may be rejected or removed."}</T></p>
      </InfoSection>

      <InfoSection title="See something wrong?">
        <p><Trans text="If a report or an account breaks these rules, tell us on the {page} page." parts={{ page: <Link href="/report-misuse"><T>{"Report misuse"}</T></Link> }} /></p>
      </InfoSection>
    </InfoPage>
      <SiteFooter />
      <SiteTabBar />
    </div>
    
  );
}

