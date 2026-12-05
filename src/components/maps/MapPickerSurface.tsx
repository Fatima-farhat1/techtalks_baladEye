"use client";

import { useEffect, useRef, useState } from "react";
import { MapPin } from "lucide-react";
import type { Marker } from "leaflet";
import { MapCanvas, GEOAPIFY_KEY, type MapInstance } from "./MapCanvas";
import { searchPlace, reversePlace } from "@/lib/api/geocoding";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { T } from "@/lib/i18n/T";
import type { LocationValue } from "@/types";

export interface MapPickerSurfaceProps { value: LocationValue | null; onChange: (value: LocationValue) => void }
const round = (n: number) => +n.toFixed(5);

export function MapPickerSurface({ value, onChange }: MapPickerSurfaceProps) {
  const { t, lang } = useLanguage();
  const [instance, setInstance] = useState<MapInstance | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const marker = useRef<Marker | null>(null);
  const latest = useRef({ onChange, lang });
  const request = useRef<AbortController | null>(null);
  useEffect(() => { latest.current = { onChange, lang }; });
  useEffect(() => () => request.current?.abort(), []);

  useEffect(() => {
    if (!instance) return;
    const { L, map } = instance;
    const pin = L.marker([33.8938, 35.5018], {
      draggable: true, title: "Location pin", alt: "Location pin",
      icon: L.divIcon({ className: "", html: '<span style="display:block;width:24px;height:24px;background:#d65a32;border:3px solid white;border-radius:50% 50% 50% 0;transform:rotate(-45deg);box-shadow:0 1px 5px #555"></span>', iconSize: [28, 36], iconAnchor: [14, 30] }),
    });
    marker.current = pin;
    const place = async (lat: number, lng: number) => {
      request.current?.abort();
      const controller = new AbortController(); request.current = controller;
      const location = { lat: round(lat), lng: round(lng), address: "Pinned location" };
      latest.current.onChange(location);
      try {
        const address = await reversePlace(lat, lng, latest.current.lang, controller.signal);
        if (!controller.signal.aborted && address) latest.current.onChange({ ...location, address: address.formatted });
      } catch { /* coordinates remain usable when reverse geocoding is unavailable */ }
    };
    const click = (event: import("leaflet").LeafletMouseEvent) => { void place(event.latlng.lat, event.latlng.lng); };
    map.on("click", click);
    pin.on("dragend", () => { const p = pin.getLatLng(); void place(p.lat, p.lng); });
    return () => { request.current?.abort(); map.off("click", click); pin.remove(); marker.current = null; };
  }, [instance]);

  useEffect(() => {
    if (!instance || !marker.current) return;
    if (!value) { marker.current.remove(); return; }
    marker.current.setLatLng([value.lat, value.lng]).addTo(instance.map);
    instance.map.setView([value.lat, value.lng], Math.max(instance.map.getZoom(), 15));
  }, [instance, value]);

  async function search() {
    if (!query.trim() || busy) return;
    request.current?.abort();
    const controller = new AbortController(); request.current = controller;
    setError(null); setBusy(true);
    try {
      const place = await searchPlace(query.trim(), lang, controller.signal);
      if (!controller.signal.aborted) {
        if (!place) setError("We couldn't find that place. Try a street or area name.");
        else onChange({ lat: round(place.lat), lng: round(place.lon), address: place.formatted });
      }
    } catch { if (!controller.signal.aborted) setError("Location search is unavailable. Place the pin on the map."); }
    finally { setBusy(false); }
  }

  if (!GEOAPIFY_KEY) {
    // Deterministic offline picker for development and tests without external service access.
    return <button type="button" aria-label={t("Map placeholder: click to place the pin")} onClick={(event) => {
      const box = event.currentTarget.getBoundingClientRect();
      onChange({ lat: round(33.92 - (event.clientY - box.top) / box.height * .05), lng: round(35.46 + (event.clientX - box.left) / box.width * .06), address: "Pinned location, Beirut" });
    }} className="relative block h-[380px] w-full rounded-xl bg-[#EDEAE3]">
      <span><T>{"Map unavailable. Click to choose an approximate location."}</T></span>
      {value && <MapPin className="absolute left-1/2 top-1/2 size-9 text-cone" aria-hidden />}
    </button>;
  }
  return <div className="relative h-[380px] overflow-hidden rounded-xl border border-line">
    <MapCanvas onReady={setInstance} onError={setFailed} />
    <div className="absolute start-12 top-3 z-10 w-[min(340px,calc(100%-72px))]">
      <div className="flex rounded-lg bg-white px-3 shadow">
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} aria-label={t("Search for a place")} placeholder={t("Search a street or area")} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); void search(); } }} className="h-10 min-w-0 flex-1 bg-transparent text-sm outline-none" />
        <button type="button" disabled={!query.trim() || busy} aria-label={t("Search for a place")} onClick={search} className="px-2 text-sm font-semibold disabled:opacity-40"><T>{"Search"}</T></button>
      </div>
      {(error || failed) && <p role="alert" className="mt-1 rounded-lg bg-white p-2 text-small"><T>{error ?? "The map isn't available right now"}</T></p>}
    </div>
  </div>;
}
