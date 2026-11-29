import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { InfoPage, InfoSection } from "@/components/info/InfoPage";
// @ts-ignore Next.js handles CSS imports at build time.
import "@/app/baladeye.css";
import {
  SiteFooter,
  SiteHeader,
  SiteTabBar,
} from "@/components/layout/SiteChrome";


export const metadata: Metadata = { title: "Privacy Policy" };



// NOTE: draft text written from how the app works today. The team should review it (and update
// the date and any contact details) before launch.

export default function  PrivacyPage({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-[color:var(--bg)] text-[color:var(--ink)]">
      <SiteHeader />
      <main className="flex-1">{children}</main>
       <InfoPage title="Privacy Policy" updated="24 November 2026" intro="This page explains what information BaladEye collects, how it is used and what is shown publicly.">
      <InfoSection title="Who we are">
        <p>BaladEye is an independent civic project for reporting public infrastructure problems in Lebanon. It is not affiliated with any municipality or ministry.</p>
      </InfoSection>

      <InfoSection title="What we collect">
        <ul>
          <li><strong>Account details:</strong> your full name, email address and password.</li>
          <li><strong>Reports:</strong> the photo you upload, the category, your description and the location you pin on the map.</li>
          <li><strong>Activity:</strong> the status history of your reports.</li>
          <li><strong>Messages:</strong> what you send through the Contact and Report misuse forms.</li>
        </ul>
        <p>We don't track your device location. "Use My Location" only asks your browser for your position when you tap it.</p>
      </InfoSection>

      <InfoSection title="How we use it">
        <ul>
          <li>To create your account and keep you logged in.</li>
          <li>To review reports, publish approved ones and show you their progress.</li>
          <li>To send you updates when a report's status changes.</li>
          <li>To answer your messages and keep the platform safe from spam and misuse.</li>
        </ul>
      </InfoSection>

      <InfoSection title="What is public">
        <p>Only reports approved by moderators are public. A public report shows its photo, category, description, location, date and status. <strong>Your name and email are never shown publicly.</strong> Pending and rejected reports are never public.</p>
        <p>Photos can contain details you didn't intend to share, such as faces or licence plates. Please follow the <Link href="/guidelines">Community guidelines</Link> when taking photos.</p>
      </InfoSection>

      <InfoSection title="Who can see your information">
        <ul>
          <li>BaladEye moderators and administrators, to review and manage reports and accounts.</li>
          <li>Municipality users, who can see the reports assigned to them.</li>
          <li>Anyone, for the public parts of approved reports described above.</li>
        </ul>
      </InfoSection>

      <InfoSection title="Sessions and cookies">
        <p>We use a session to keep you logged in. If you choose "Keep me logged in", you stay logged in on that device for longer. You can log out at any time.</p>
      </InfoSection>

      <InfoSection title="Your choices">
        <p>You can ask us to correct or delete your account information by writing to us on the <Link href="/contact">Contact</Link> page. Deleting an account does not automatically remove reports that are already public.</p>
      </InfoSection>

      <InfoSection title="Changes to this policy">
        <p>If we change this policy, we will update the date at the top of this page.</p>
      </InfoSection>

      <InfoSection title="Questions">
        <p>Questions about your privacy? Use the <Link href="/contact">Contact</Link> page.</p>
      </InfoSection>
    </InfoPage>
      <SiteFooter />
      <SiteTabBar />
    </div>
    
  );
}
