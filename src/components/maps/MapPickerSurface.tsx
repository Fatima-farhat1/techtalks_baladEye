"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { APIProvider, Map as GoogleMap, useMap, useMapsLibrary } from "@vis.gl/react-google-maps";
import { MapPin, Search } from "lucide-react";
import { LEBANON_BOUNDS, LEBANON_RESTRICTION } from "@/features/reports/constants";
import { getMapStyles, MAP_BACKGROUND } from "@/features/reports/lib/map-style";
import type { LocationValue } from "@/types";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { T } from "@/lib/i18n/T";

export interface MapPickerSurfaceProps {
  value: LocationValue | null;
  onChange: (value: LocationValue) => void;
}

const FALLBACK_ADDRESS = "Pinned location";
const round = (n: number) => +n.toFixed(5);

function PickerMap({ value, onChange }: MapPickerSurfaceProps) {
  const { t } = useLanguage();
  const map = useMap();
  const geocodingLib = useMapsLibrary("geocoding");
  const geocoder = useMemo(() => (geocodingLib ? new geocodingLib.Geocoder() : null), [geocodingLib]);
  const marker = useRef<google.maps.Marker | null>(null);
  const fromMap = useRef(false);
  const [query, setQuery] = useState("");
  const [searchError, setSearchError] = useState<string | null>(null);

  const onChangeRef = useRef(onChange);
  useEffect(() => { onChangeRef.current = onChange; });

  const place = useCallback(async (lat: number, lng: number) => {
    fromMap.current = true;
    onChangeRef.current({ lat: round(lat), lng: round(lng), address: FALLBACK_ADDRESS }); // pin moves instantly
    try {
      const res = await geocoder?.geocode({ location: { lat, lng } });
      const address = res?.results[0]?.formatted_address;
      if (address) onChangeRef.current({ lat: round(lat), lng: round(lng), address });
    } catch { /* keep the fallback address */ }
  }, [geocoder]);
  const placeRef = useRef(place);
  useEffect(() => { placeRef.current = place; });

  // Create the draggable pin and listen for clicks.
  useEffect(() => {
    if (!map) return;
    const m = new google.maps.Marker({ map, draggable: true, visible: false });
    marker.current = m;
    const click = map.addListener("click", (e: google.maps.MapMouseEvent) => {
      if (e.latLng) placeRef.current(e.latLng.lat(), e.latLng.lng());
    });
    const drag = m.addListener("dragend", () => {
      const p = m.getPosition();
      if (p) placeRef.current(p.lat(), p.lng());
    });
    return () => { click.remove(); drag.remove(); m.setMap(null); marker.current = null; };
  }, [map]);

  // Keep the pin in sync with `value` (also when "Use My Location" sets it).
  useEffect(() => {
    const m = marker.current;
    if (!map || !m) return;
    if (!value) { m.setVisible(false); return; }
    const pos = { lat: value.lat, lng: value.lng };
    m.setPosition(pos);
    m.setVisible(true);
    if (!fromMap.current) {
      map.panTo(pos);
      if ((map.getZoom() ?? 0) < 15) map.setZoom(16);
    }
    fromMap.current = false;
  }, [map, value]);

  async function search() {
    if (!geocoder || !query.trim() || !map) return;
    setSearchError(null);
    try {
      const res = await geocoder.geocode({ address: query, region: "LB", bounds: { ...LEBANON_BOUNDS } });
      const loc = res.results[0]?.geometry.location;
      if (!loc) throw new Error("none");
      map.panTo(loc);
      map.setZoom(16);
      placeRef.current(loc.lat(), loc.lng());
    } catch {
      setSearchError("We couldn't find that place. Try a street or area name.");
    }
  }

  return (
    <div className="relative h-[380px] overflow-hidden rounded-xl border border-line">
      {/* No <form> here: this renders inside a portal and a submit would bubble to the report form. */}
      <div className="absolute left-3 top-3 z-10 w-[min(320px,calc(100%-24px))]">
        <div className="flex items-center gap-2 rounded-lg bg-white px-3 shadow">
          <Search className="size-4 shrink-0 text-muted" aria-hidden />
          <input
            type="search" value={query} aria-label={t("Search for a place")}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); search(); } }}
            placeholder={t("Search a street or area")}
            className="h-10 min-w-0 flex-1 bg-transparent text-sm outline-none"
          />
        </div>
        {searchError && <p role="alert" className="mt-1.5 rounded-lg bg-white px-3 py-1.5 text-small text-status-rejected shadow">{searchError}</p>}
      </div>

      <GoogleMap
        styles={getMapStyles()}
        backgroundColor={MAP_BACKGROUND}
        {...(value
          ? { defaultCenter: { lat: value.lat, lng: value.lng }, defaultZoom: 16 }
          : { defaultBounds: { ...LEBANON_BOUNDS, padding: 24 } })}
        minZoom={7}
        restriction={{ latLngBounds: { ...LEBANON_RESTRICTION }, strictBounds: false }}
        gestureHandling="greedy"
        zoomControl
        mapTypeControl={false}
        fullscreenControl={false}
        streetViewControl={false}
        clickableIcons={false}
        style={{ width: "100%", height: "100%" }}
        aria-label={t("Map: click to place the pin")}
      />
    </div>
  );
}

/** Old click-to-place placeholder, used only when no Google Maps key is set. */
function Fallback({ value, onChange }: MapPickerSurfaceProps) {
  const { t } = useLanguage();
  const B = { north: 33.92, south: 33.87, west: 35.46, east: 35.52 };
  function click(e: React.MouseEvent<HTMLButtonElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    onChange({ lat: round(B.north - y * (B.north - B.south)), lng: round(B.west + x * (B.east - B.west)), address: "Pinned location, Beirut" });
  }
  const pin = value && {
    left: `${((value.lng - B.west) / (B.east - B.west)) * 100}%`,
    top: `${((B.north - value.lat) / (B.north - B.south)) * 100}%`,
  };
  return (
    <button type="button" onClick={click} aria-label={t("Map placeholder: click to place the pin")}
      className="relative block h-[380px] w-full cursor-crosshair overflow-hidden rounded-xl bg-[#EDEAE3]">
      <span className="absolute left-3 top-3 rounded-lg bg-white px-3 py-1.5 text-small shadow"><T>{"Set NEXT_PUBLIC_GOOGLE_MAPS_API_KEY for the real map"}</T></span>
      {pin && <MapPin className="absolute size-9 -translate-x-1/2 -translate-y-full fill-cone text-white drop-shadow" style={pin} aria-hidden />}
    </button>
  );
}

export function MapPickerSurface(props: MapPickerSurfaceProps) {
  const key = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  if (!key) return <Fallback {...props} />;
  return (
    <APIProvider apiKey={key} language="en" region="LB">
      <PickerMap {...props} />
    </APIProvider>
  );
}
