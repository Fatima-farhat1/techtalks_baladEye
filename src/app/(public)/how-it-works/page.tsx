import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { Camera, Info, MapPin, RefreshCw, Shield } from "lucide-react";
import { InfoPage, InfoSection } from "@/components/info/InfoPage";
import { buttonStyles } from "@/components/ui";
import { STATUS_META } from "@/lib/constants";
import type { ReportStatus } from "@/types";
// @ts-ignore Next.js handles CSS imports at build time.
import "@/app/baladeye.css";
import {
  SiteFooter,
  SiteHeader,
  SiteTabBar,
} from "@/components/layout/SiteChrome";

export const metadata: Metadata = { title: "How It Works" };

const STEPS = [
  { icon: Camera, title: "Snap a photo", text: "Take a clear picture of the problem from where you're standing." },
  { icon: MapPin, title: "Drop a pin", text: "Move the pin to the exact spot on the map and confirm the address." },
  { icon: Shield, title: "We review it", text: "A BaladEye moderator checks for duplicates and spam, usually within 48 hours." },
  { icon: RefreshCw, title: "Track it to the end", text: "Follow status updates, from approval to the confirmed repair." },
];

const JOURNEY: [ReportStatus, string][] = [
  ["pending", "You submitted the report. Only you can see it."],
  ["under_review", "A moderator checks for duplicates, spam and a clear photo."],
  ["approved", "The report is public on the map."],
  ["in_progress", "Repair work has started."],
  ["waiting_confirmation", "The municipality sent after-repair photos. A BaladEye admin checks that it is fixed."],
  ["resolved", "The admin confirmed the repair."],
];

const ROLES = [
  ["Residents", "report problems, follow their reports and see every status change."],
  ["Moderators", "review new reports and approve them or reject them with a reason."],
  ["Municipality users", "see the reports assigned to them, update repair progress and send after-repair photos."],
  ["BaladEye admins", "assign approved reports to a municipality and confirm that a repair is really fixed."],
];



export default function HowItWorksLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-[color:var(--bg)] text-[color:var(--ink)]">
      <SiteHeader />
      <main className="flex-1">{children}</main>
       <InfoPage title="How BaladEye works" intro="Four steps from “someone should fix this” to fixed.">
      <ol className="mt-8 grid gap-4 sm:grid-cols-2">
        {STEPS.map(({ icon: Icon, title, text }, i) => (
          <li key={title} className="rounded-xl border border-line bg-white p-5">
            <span className="flex size-10 items-center justify-center rounded-lg bg-ink text-white"><Icon className="size-5" aria-hidden /></span>
            <p className="mt-3 text-small text-muted">STEP {i + 1}</p>
            <h2 className="text-h3">{title}</h2>
            <p className="mt-1 text-sm font-normal text-muted">{text}</p>
          </li>
        ))}
      </ol>

      <InfoSection title="The life of a report">
        <ol className="!list-none !ml-0 space-y-3">
          {JOURNEY.map(([status, text]) => (
            <li key={status} className="!ml-0 flex items-start gap-3">
              <span className={`mt-1.5 size-2.5 shrink-0 rounded-full ${STATUS_META[status].dot}`} aria-hidden />
              <span><strong>{STATUS_META[status].label}.</strong> {text}</span>
            </li>
          ))}
        </ol>
        <p>A moderator can also <strong>reject</strong> a report and write the reason. Rejected and pending reports are never public.</p>
      </InfoSection>

      <InfoSection title="Who does what">
        <ul>
          {ROLES.map(([who, what]) => <li key={who}><strong>{who}</strong> {what}</li>)}
        </ul>
      </InfoSection>

      <div className="mt-8 flex gap-3 rounded-xl bg-line/50 p-4 text-sm font-normal text-muted">
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
        <p>BaladEye is an independent platform. Moderator and admin decisions confirm that a report is credible or that a repair is fixed. They are not official municipal verification and do not guarantee a repair. For emergencies call <strong className="text-ink">112</strong> or <strong className="text-ink">175</strong> (Civil Defense).</p>
      </div>

      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/report/new" className={buttonStyles({ variant: "primary", size: "lg" })}>Report an Issue</Link>
        <Link href="/explore" className={buttonStyles({ variant: "outline", size: "lg" })}>Explore Map</Link>
      </div>
    </InfoPage>

      <SiteFooter />
      <SiteTabBar />
    </div>
    
  );
}


