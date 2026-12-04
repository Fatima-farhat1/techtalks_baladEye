"use client";

import { useEffect } from "react";
import Link from "next/link";
import { APIProvider, Map as GoogleMap, useMap } from "@vis.gl/react-google-maps";
import { MapLegend } from "@/features/reports/components/MapLegend";
import { LEBANON_BOUNDS } from "@/features/reports/constants";
import { getMapStyles, MAP_BACKGROUND } from "@/features/reports/lib/map-style";
import { markerIcon } from "@/features/reports/lib/pin";
import type { PublicReport } from "@/features/reports/types";
import { useLanguage } from "@/lib/i18n/LanguageProvider";

/** One pin per report, same pins as the Explore Reports map. */
function Pins({ reports }: { reports: PublicReport[] }) {
  const map = useMap();
  useEffect(() => {
    if (!map) return;
    const markers = reports.map(
      (r) =>
        new google.maps.Marker({
          map,
          position: { lat: r.latitude, lng: r.longitude },
          icon: markerIcon(r.category, r.status, false),
          clickable: false,
        }),
    );
    return () => markers.forEach((m) => m.setMap(null));
  }, [map, reports]);
  return null;
}

/** Small live preview of the public reports. Click it to open the full map. Uses the same Google map and style as /explore. */
export function HeroMap({ reports }: { reports: PublicReport[] }) {
  const { t } = useLanguage();
  const key = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  const frame = "relative block h-72 overflow-hidden rounded-2xl border border-line shadow-sm lg:h-[420px]";

  if (!key) {
    return (
      <Link href="/explore" aria-label={t("Open the full map of reports")} className={`${frame} grid place-items-center bg-[#ECE9E1] p-6 text-center`}>
        <span className="text-sm font-semibold">{t("The map isn't available right now")}</span>
      </Link>
    );
  }

  return (
    <div className={frame}>
      <APIProvider apiKey={key} language="en" region="LB">
        <GoogleMap
          styles={getMapStyles()}
          backgroundColor={MAP_BACKGROUND}
          defaultBounds={{ ...LEBANON_BOUNDS, padding: 16 }}
          gestureHandling="none"
          disableDefaultUI
          keyboardShortcuts={false}
          clickableIcons={false}
          style={{ width: "100%", height: "100%" }}
        >
          <Pins reports={reports} />
        </GoogleMap>
      </APIProvider>
      <MapLegend />
      {/* Transparent link over the whole map: a click anywhere opens the full map. */}
      <Link href="/explore" aria-label={t("Open the full map of reports")} className="absolute inset-0 z-10" />
      <span className="pointer-events-none absolute bottom-4 end-3 z-20 rounded-lg bg-white px-3 py-1.5 text-small font-semibold shadow">
        {t("Open full map")}
      </span>
    </div>
  );
}
