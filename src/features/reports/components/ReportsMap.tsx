"use client";

import { useEffect, useRef } from "react";
import { InfoWindow, Map, useMap } from "@vis.gl/react-google-maps";
import {
  FOCUS_ZOOM,
  LEBANON_BOUNDS,
  LEBANON_RESTRICTION,
} from "../constants";
import { reportTitle } from "../lib/format";
import { getMapStyles, MAP_BACKGROUND } from "../lib/map-style";
import { markerIcon, pinHeight } from "../lib/pin";
import type { PublicReport } from "../types";
import { MapEmpty, MapLoading } from "./MapStates";
import { MapLegend } from "./MapLegend";
import { ReportPreview } from "./ReportPreview";
import { useLanguage } from "@/lib/i18n/LanguageProvider";

export interface MapSelection {
  id: string;
  /** Where the selection came from: decides whether the map should fly there. */
  source: "map" | "list";
  nonce: number;
}

/**
 * One marker per report. Rendered INSIDE <Map> (uses useMap()).
 *
 * Classic google.maps.Marker is used (not AdvancedMarker) because custom map
 * colours (JSON styles) only work on maps WITHOUT a Map ID, and AdvancedMarker
 * requires a Map ID. Google has deprecated google.maps.Marker (2024) but states
 * it is not scheduled for removal and that 12 months' notice will be given.
 */
function ReportMarkers({
  reports,
  selectedId,
  onSelect,
}: {
  reports: PublicReport[];
  selectedId: string | null;
  onSelect: (id: string | null, source: "map" | "list") => void;
}) {
  const map = useMap();
  const markers = useRef(new globalThis.Map<string, google.maps.Marker>());

  // Add / remove markers so they always match `reports`.
  useEffect(() => {
    if (!map) return;
    const store = markers.current;
    const wanted = new Set(reports.map((r) => r.id));

    for (const [id, marker] of store) {
      if (wanted.has(id)) continue;
      google.maps.event.clearInstanceListeners(marker);
      marker.setMap(null);
      store.delete(id);
    }
    for (const r of reports) {
      if (store.has(r.id)) continue;
      const marker = new google.maps.Marker({
        map,
        position: { lat: r.latitude, lng: r.longitude },
        title: reportTitle(r),
        icon: markerIcon(r.category, r.status, false),
      });
      marker.addListener("click", () => onSelect(r.id, "map"));
      store.set(r.id, marker);
    }
  }, [map, reports, onSelect]);

  // Enlarge + raise the selected marker.
  useEffect(() => {
    for (const r of reports) {
      const marker = markers.current.get(r.id);
      if (!marker) continue;
      const selected = r.id === selectedId;
      marker.setIcon(markerIcon(r.category, r.status, selected));
      marker.setZIndex(selected ? 1000 : null);
    }
  }, [map, reports, selectedId]);

  // Remove everything when the map is unmounted.
  useEffect(() => {
    const store = markers.current;
    return () => {
      store.forEach((marker) => {
        google.maps.event.clearInstanceListeners(marker);
        marker.setMap(null);
      });
      store.clear();
    };
  }, []);

  return null;
}

/**
 * Moves the camera. Must be rendered INSIDE <Map> (uses useMap()).
 *  - when the set of visible reports changes: fit them (or Lebanon when no filter)
 *  - when a report is picked from the list: pan + zoom to its marker
 */
function MapController({
  reports,
  isFiltered,
  selected,
  selection,
}: {
  reports: PublicReport[];
  isFiltered: boolean;
  selected: PublicReport | null;
  selection: MapSelection | null;
}) {
  const map = useMap();

  // 1) Fit visible reports. The first run is skipped: <Map defaultBounds> already
  //    shows the whole country. Comparing a key (not a boolean) keeps this safe
  //    under React strict-mode double effects.
  const key = reports.map((r) => r.id).join(",");
  const lastKey = useRef<string | null>(null);
  useEffect(() => {
    if (!map) return;
    if (lastKey.current === null) {
      lastKey.current = key;
      return;
    }
    if (lastKey.current === key) return;
    lastKey.current = key;
    if (reports.length === 0) return;

    if (!isFiltered) {
      map.fitBounds({ ...LEBANON_BOUNDS }, 24);
      return;
    }
    const bounds = new google.maps.LatLngBounds();
    reports.forEach((r) => bounds.extend({ lat: r.latitude, lng: r.longitude }));
    map.fitBounds(bounds, 72);
    // A single report would otherwise zoom to street-level maximum.
    google.maps.event.addListenerOnce(map, "idle", () => {
      if ((map.getZoom() ?? 0) > FOCUS_ZOOM) map.setZoom(FOCUS_ZOOM);
    });
  }, [map, key, reports, isFiltered]);

  // 2) Focus the marker of a report chosen from the list.
  useEffect(() => {
    if (!map || !selected || selection?.source !== "list") return;
    map.panTo({ lat: selected.latitude, lng: selected.longitude });
    if ((map.getZoom() ?? 0) < FOCUS_ZOOM) map.setZoom(FOCUS_ZOOM);
    // `selection` (with its nonce) re-triggers when the same card is clicked again.
  }, [map, selected, selection]);

  return null;
}

export function ReportsMap({
  reports,
  isFiltered,
  selection,
  selected,
  onSelect,
  onClearFilters,
  loading,
}: {
  reports: PublicReport[];
  isFiltered: boolean;
  selection: MapSelection | null;
  selected: PublicReport | null;
  onSelect: (id: string | null, source: "map" | "list") => void;
  onClearFilters: () => void;
  loading: boolean;
}) {
  const { t } = useLanguage();
  return (
    <>
      <Map
        // No mapId on purpose: it lets us apply the design's map colours.
        styles={getMapStyles()}
        backgroundColor={MAP_BACKGROUND}
        defaultBounds={{ ...LEBANON_BOUNDS, padding: 24 }}
        minZoom={7}
        restriction={{ latLngBounds: { ...LEBANON_RESTRICTION }, strictBounds: false }}
        zoomControl
        mapTypeControl={false}
        fullscreenControl={false}
        streetViewControl={false}
        clickableIcons={false}
        onClick={() => onSelect(null, "map")}
        style={{ width: "100%", height: "100%" }}
        aria-label={t("Map of publicly reported problems in Lebanon")}
      >
        <MapController
          reports={reports}
          isFiltered={isFiltered}
          selected={selected}
          selection={selection}
        />
        <ReportMarkers
          reports={reports}
          selectedId={selected?.id ?? null}
          onSelect={onSelect}
        />
        {selected && (
          <InfoWindow
            position={{ lat: selected.latitude, lng: selected.longitude }}
            pixelOffset={[0, -(pinHeight(true) + 6)]}
            headerDisabled
            shouldFocus={selection?.source === "map"}
            // Only the X button clears the selection. We deliberately avoid
            // `onClose`: it also fires when the window re-opens for another report.
            onCloseClick={() => onSelect(null, "map")}
          >
            <ReportPreview report={selected} onClose={() => onSelect(null, "map")} />
          </InfoWindow>
        )}
      </Map>
      <MapLegend />
      {loading && <MapLoading />}
      {!loading && reports.length === 0 && (
        <MapEmpty onClear={isFiltered ? onClearFilters : undefined} />
      )}
    </>
  );
}
