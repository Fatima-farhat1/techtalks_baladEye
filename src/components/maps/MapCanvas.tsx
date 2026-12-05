"use client";

import { useEffect, useRef } from "react";
import type * as Leaflet from "leaflet";
import "leaflet/dist/leaflet.css";
import { LEBANON_BOUNDS, LEBANON_RESTRICTION } from "@/features/reports/constants";
import { useLanguage } from "@/lib/i18n/LanguageProvider";

export interface MapInstance { map: Leaflet.Map; L: typeof Leaflet }
export const GEOAPIFY_KEY = process.env.NEXT_PUBLIC_GEOAPIFY_KEY;

/** Load Leaflet only in the browser. Every map uses the same Geoapify tiles and attribution. */
export function MapCanvas({ onReady, onError, compact = false, label = "Map" }: {
  onReady: (instance: MapInstance | null) => void;
  onError?: (failed: boolean) => void;
  compact?: boolean;
  label?: string;
}) {
  const { t } = useLanguage();
  const container = useRef<HTMLDivElement>(null);
  const callbacks = useRef({ onReady, onError });
  useEffect(() => { callbacks.current = { onReady, onError }; });
  useEffect(() => {
    let active = true;
    let map: Leaflet.Map | undefined;
    let resize: ResizeObserver | undefined;
    if (!GEOAPIFY_KEY) return;
    import("leaflet").then((L) => {
      if (!active || !container.current) return;
      const bounds = LEBANON_BOUNDS;
      const limit = LEBANON_RESTRICTION;
      map = L.map(container.current, {
        zoomControl: !compact, dragging: !compact, scrollWheelZoom: !compact,
        doubleClickZoom: !compact, touchZoom: !compact, keyboard: !compact,
        minZoom: 7, maxZoom: 19,
        maxBounds: [[limit.south, limit.west], [limit.north, limit.east]],
      });
      map.fitBounds([[bounds.south, bounds.west], [bounds.north, bounds.east]]);
      const tiles = L.tileLayer(`https://maps.geoapify.com/v1/tile/osm-bright/{z}/{x}/{y}.png?apiKey=${encodeURIComponent(GEOAPIFY_KEY!)}`, {
        maxZoom: 19,
        attribution: '© <a href="https://www.geoapify.com/">Geoapify</a> | © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      });
      tiles.on("tileload", () => { if (active) { container.current?.setAttribute("data-map-ready", "true"); callbacks.current.onError?.(false); } });
      tiles.on("tileerror", () => { if (active) callbacks.current.onError?.(true); });
      tiles.addTo(map);
      callbacks.current.onReady({ map, L });
      resize = new ResizeObserver(() => map?.invalidateSize());
      resize.observe(container.current);
    }).catch(() => { if (active) callbacks.current.onError?.(true); });
    return () => { active = false; resize?.disconnect(); callbacks.current.onReady(null); map?.remove(); };
  }, [compact]);
  return <div ref={container} role="region" aria-label={t(label)} className="relative z-0 h-full w-full" />;
}
