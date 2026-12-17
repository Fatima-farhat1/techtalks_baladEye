"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { MapCanvas, GEOAPIFY_KEY, type MapInstance } from "@/components/maps/MapCanvas";
import { MapLegend } from "@/features/reports/components/MapLegend";
import { pinSvg } from "@/features/reports/lib/pin";
import type { PublicReport } from "@/features/reports/types";
import { useLanguage } from "@/lib/i18n/LanguageProvider";

export function HeroMap({ reports }: { reports: PublicReport[] }) {
  const { t } = useLanguage();
  const [instance, setInstance] = useState<MapInstance | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!instance) return;
    const { L, map } = instance;
    const pins = reports.map((r) => L.marker([r.latitude, r.longitude], { interactive: false, icon: L.divIcon({ className: "", html: pinSvg(r.category, r.status, false), iconSize: [36, 50], iconAnchor: [18, 46] }) }).addTo(map));
    return () => { pins.forEach((pin) => pin.remove()); };
  }, [instance, reports]);
  return <div className="relative block h-72 overflow-hidden rounded-2xl border border-line shadow-sm lg:h-[420px]">
    {GEOAPIFY_KEY && <MapCanvas compact onReady={setInstance} onError={setFailed} />}
    {(!GEOAPIFY_KEY || failed) && <p className="absolute inset-0 grid place-items-center bg-paper p-6 text-center text-sm font-semibold">{t("The map isn't available right now")}</p>}
    <MapLegend />
    <Link href="/explore" aria-label={t("Open the full map of reports")} className="absolute inset-x-0 bottom-6 top-0 z-10" />
    <span className="pointer-events-none absolute end-3 top-3 z-20 sm:bottom-8 sm:top-auto rounded-lg bg-white px-3 py-1.5 text-small font-semibold shadow">{t("Open full map")}</span>
  </div>;
}
