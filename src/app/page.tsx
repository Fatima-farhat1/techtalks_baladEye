import Link from "next/link";
import { SiteShell } from "@/components/layout/SiteShell";
import { buttonStyles } from "@/components/ui";

// Placeholder: the full landing page is built after the foundation sprint.
export default function HomePage() {
  return (
    <SiteShell>
      <section className="container-page py-16">
        <h1 className="text-h1 sm:text-display text-ink">See a broken street? Put it on the map.</h1>
        <p className="mt-4 max-w-xl text-body text-muted">Foundation is ready. Landing page comes next.</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/report/new" className={buttonStyles({ variant: "primary", size: "lg" })}>Report an Issue</Link>
          <Link href="/design-system" className={buttonStyles({ variant: "outline", size: "lg" })}>View design system</Link>
        </div>
      </section>
    </SiteShell>
  );
}
