import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { InfoPage, InfoSection } from "@/components/info/InfoPage";
import { buttonStyles, CategoryIcon } from "@/components/ui";
import { CATEGORY_OPTIONS } from "@/lib/constants";
// @ts-ignore Next.js handles CSS imports at build time.
import "@/app/baladeye.css";
import {
  SiteFooter,
  SiteHeader,
  SiteTabBar,
} from "@/components/layout/SiteChrome";


export const metadata: Metadata = { title: "About" };

const STEPS = [
  ["Snap a photo", "Take a clear picture of the problem from where you're standing."],
  ["Drop a pin", "Move the pin to the exact spot on the map and confirm the address."],
  ["We review it", "A BaladEye moderator checks for duplicates and spam, usually within 48 hours."],
  ["Track it to the end", "Follow status updates until the repair is confirmed."],
];




export default function AboutPage({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-[color:var(--bg)] text-[color:var(--ink)]">
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <InfoPage title="About BaladEye" intro="BaladEye (عين البلد) is a community platform for documenting public infrastructure problems across Lebanon, built by residents and reviewed by volunteer moderators.">
      <InfoSection title="Why we exist">
        <p>Broken streets, dark corners and leaking pipes are easy to notice and hard to track. BaladEye puts them on a public map, with a photo and an exact location, so problems are visible and their progress can be followed.</p>
      </InfoSection>

      <InfoSection title="How it works">
        <ol>
          {STEPS.map(([title, text]) => <li key={title}><strong>{title}.</strong> {text}</li>)}
        </ol>
      </InfoSection>

      <InfoSection title="What you can report">
        <ul className="!list-none !ml-0 grid gap-3 sm:grid-cols-2">
          {CATEGORY_OPTIONS.map((c) => (
            <li key={c.id} className="!ml-0 flex items-center gap-3 rounded-xl border border-line bg-white p-3">
              <CategoryIcon category={c.id} />
              <span><span className="block text-sm font-semibold text-ink">{c.label}</span><span className="text-small">{c.description}</span></span>
            </li>
          ))}
        </ul>
      </InfoSection>

      <InfoSection title="Independent, not official">
        <p>BaladEye is an independent civic project. It is not affiliated with any municipality or ministry. When a moderator approves a report, it means the report looks credible. It does not guarantee that a repair will happen. For emergencies call <strong>112</strong> or <strong>175</strong> (Civil Defense).</p>
      </InfoSection>

      <div className="mt-10 flex flex-wrap gap-3">
        <Link href="/report/new" className={buttonStyles({ variant: "primary", size: "lg" })}>Report an Issue</Link>
        <Link href="/explore" className={buttonStyles({ variant: "outline", size: "lg" })}>Explore Map</Link>
      </div>
    </InfoPage>

      <SiteFooter />
      <SiteTabBar />
    </div>
    
  );
}

