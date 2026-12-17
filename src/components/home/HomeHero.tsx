"use client";

import Link from "next/link";
import { Camera, Map as MapIcon, MapPin } from "lucide-react";
import { buttonStyles } from "@/components/ui";
import type { PublicReport } from "@/features/reports/types";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { HeroMap } from "./HeroMap";
import { FreshnessNote } from "./FreshnessNote";

export function HomeHero({ reports }: { reports: PublicReport[] }) {
  const { t } = useLanguage();
  return (
    <section className="container-page grid grid-cols-1 items-center gap-10 py-12 lg:grid-cols-[1.05fr_1fr] lg:py-20">
      <div>
        <p className="inline-flex items-center gap-1.5 rounded-full border border-cone/30 bg-cone/10 px-3 py-1 text-small text-cone">
          <MapPin className="size-3.5" aria-hidden /> {t("Covering districts across Lebanon")}
        </p>
        <h1 className="mt-5 text-[2.5rem] font-bold leading-[1.1] sm:text-display">{t("See a broken street? Put it on the map.")}</h1>
        <p className="mt-5 max-w-xl text-body font-normal text-muted">
          {t("Report potholes, dead streetlights, overflowing bins and water leaks with a photo and a pin. Every report is reviewed, made public, and tracked until it's fixed.")}
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Link href="/report/new" className={buttonStyles({ variant: "primary", size: "lg" })}>
            <Camera className="size-5" aria-hidden /> {t("Report an Issue")}
          </Link>
          <Link href="/explore" className={buttonStyles({ variant: "outline", size: "lg" })}>
            <MapIcon className="size-5" aria-hidden /> {t("Explore Map")}
          </Link>
        </div>
      </div>
      <div>
        <HeroMap reports={reports} />
        <FreshnessNote className="mt-2" />
      </div>
    </section>
  );
}
