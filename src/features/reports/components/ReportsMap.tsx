"use client";

import { useEffect, useState } from "react";
import { MapCanvas, type MapInstance } from "@/components/maps/MapCanvas";
import { LEBANON_BOUNDS, FOCUS_ZOOM } from "../constants";
import { pinSvg, pinHeight } from "../lib/pin";
import type { PublicReport } from "../types";
import { MapEmpty, MapLoading } from "./MapStates";
import { MapLegend } from "./MapLegend";
import { ReportPreview } from "./ReportPreview";
import { T } from "@/lib/i18n/T";
import { useLanguage } from "@/lib/i18n/LanguageProvider";

export interface MapSelection { id: string; source: "map" | "list"; nonce: number }

export function ReportsMap({ reports, isFiltered, selection, selected, onSelect, onClearFilters }: {
  reports: PublicReport[]; isFiltered: boolean; selection: MapSelection | null; selected: PublicReport | null;
  onSelect: (id: string | null, source: "map" | "list") => void; onClearFilters: () => void; loading?: boolean;
}) {
  const { t } = useLanguage();
  const [instance, setInstance] = useState<MapInstance | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!instance) return;
    const { L, map } = instance;
    const pins = reports.map((report) => {
      const chosen = selected?.id === report.id;
      const icon = L.divIcon({ className: "", html: pinSvg(report.category, report.status, chosen), iconSize: [36, 50], iconAnchor: [18, pinHeight(false)] });
      return L.marker([report.latitude, report.longitude], { icon, title: report.title, alt: report.title, zIndexOffset: chosen ? 1000 : 0 })
        .on("click", () => onSelect(report.id, "map")).addTo(map);
    });
    const clear = () => onSelect(null, "map");
    map.on("click", clear);
    return () => { pins.forEach((pin) => pin.remove()); map.off("click", clear); };
  }, [instance, reports, selected?.id, onSelect]);
  useEffect(() => {
    if (!instance) return;
    const { map, L } = instance;
    const bounds = LEBANON_BOUNDS;
    if (!isFiltered) map.fitBounds([[bounds.south, bounds.west], [bounds.north, bounds.east]], { padding: [24, 24] });
    else if (reports.length) map.fitBounds(L.latLngBounds(reports.map((r) => [r.latitude, r.longitude])), { padding: [72, 72], maxZoom: FOCUS_ZOOM });
  }, [instance, reports, isFiltered]);
  useEffect(() => {
    if (instance && selected) instance.map.setView([selected.latitude, selected.longitude], Math.max(instance.map.getZoom(), FOCUS_ZOOM));
  }, [instance, selected, selection]);
  return <>
    <MapCanvas onReady={setInstance} onError={setFailed} label={t("Map of publicly reported problems in Lebanon")} />
    <MapLegend />
    {!instance && <MapLoading />}
    {failed && <p role="alert" className="absolute start-14 top-3 z-10 rounded bg-white p-2"><T>{"The map isn't available right now"}</T></p>}
    {selected && <div className="map-report-preview absolute bottom-12 start-3 z-10 max-h-[80%] w-[min(320px,calc(100%-24px))] overflow-auto rounded-xl bg-white p-3 shadow-xl"><ReportPreview report={selected} onClose={() => onSelect(null, "map")} /></div>}
    {instance && reports.length === 0 && <MapEmpty onClear={isFiltered ? onClearFilters : undefined} />}
  </>;
}
