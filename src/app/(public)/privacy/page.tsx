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


export const metadata: Metadata = { title: "Privacy Policy" };



// NOTE: draft text written from how the app works today. The team should review it (and update
// the date and any contact details) before launch.

export default function  PrivacyPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[color:var(--bg)] text-[color:var(--ink)]">
      <SiteHeader />
      <main className="flex-1" />
       <InfoPage title="Privacy Policy" updated="24 November 2026" intro="This page explains what information BaladEye collects, how it is used and what is shown publicly.">
      <InfoSection title="Who we are">
        <p><T>{"BaladEye is an independent civic project for reporting public infrastructure problems in Lebanon. It is not affiliated with any municipality or ministry."}</T></p>
      </InfoSection>

      <InfoSection title="What we collect">
        <ul>
          <li><strong><T>{"Account details:"}</T></strong> <T>{"your full name, email address and password."}</T></li>
          <li><strong><T>{"Reports:"}</T></strong> <T>{"the photo you upload, the category, your description and the location you pin on the map."}</T></li>
          <li><strong><T>{"Activity:"}</T></strong> <T>{"the status history of your reports."}</T></li>
          <li><strong><T>{"Messages:"}</T></strong> <T>{"what you send through the Contact and Report misuse forms."}</T></li>
        </ul>
        <p><T>{"We don't track your device location. \"Use My Location\" only asks your browser for your position when you tap it."}</T></p>
      </InfoSection>

      <InfoSection title="How we use it">
        <ul>
          <li><T>{"To create your account and keep you logged in."}</T></li>
          <li><T>{"To review reports, publish approved ones and show you their progress."}</T></li>
          <li><T>{"To send you updates when a report's status changes."}</T></li>
          <li><T>{"To answer your messages and keep the platform safe from spam and misuse."}</T></li>
        </ul>
      </InfoSection>

      <InfoSection title="What is public">
        <p><T>{"Only reports approved by moderators are public. A public report shows its photo, category, description, location, date and status."}</T> <strong><T>{"Your name and email are never shown publicly."}</T></strong> <T>{"Pending and rejected reports are never public."}</T></p>
        <p><Trans text="Photos can contain details you didn't intend to share, such as faces or licence plates. Please follow the {guidelines} when taking photos." parts={{ guidelines: <Link href="/guidelines"><T>{"Community guidelines"}</T></Link> }} /></p>
      </InfoSection>

      <InfoSection title="Who can see your information">
        <ul>
          <li><T>{"BaladEye moderators and administrators, to review and manage reports and accounts."}</T></li>
          <li><T>{"Municipality users, who can see the reports assigned to them."}</T></li>
          <li><T>{"Anyone, for the public parts of approved reports described above."}</T></li>
        </ul>
      </InfoSection>

      <InfoSection title="Sessions and cookies">
        <p><T>{"We use a session to keep you logged in. If you choose \"Keep me logged in\", you stay logged in on that device for longer. You can log out at any time."}</T></p>
      </InfoSection>

      <InfoSection title="Your choices">
        <p><Trans text="You can ask us to correct or delete your account information by writing to us on the {contact} page. Deleting an account does not automatically remove reports that are already public." parts={{ contact: <Link href="/contact"><T>{"Contact"}</T></Link> }} /></p>
      </InfoSection>

      <InfoSection title="Changes to this policy">
        <p><T>{"If we change this policy, we will update the date at the top of this page."}</T></p>
      </InfoSection>

      <InfoSection title="Questions">
        <p><Trans text="Questions about your privacy? Use the {contact} page." parts={{ contact: <Link href="/contact"><T>{"Contact"}</T></Link> }} /></p>
      </InfoSection>
    </InfoPage>
      <SiteFooter />
      <SiteTabBar />
    </div>
    
  );
}
