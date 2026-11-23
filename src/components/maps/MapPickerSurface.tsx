"use client";

import { MapPin } from "lucide-react";
import type { LocationValue } from "@/types";

export interface MapPickerSurfaceProps {
  value: LocationValue | null;
  onChange: (value: LocationValue) => void;
}

/**
 * PLACEHOLDER map. Replace the body of this component with the Google Maps component
 * from Developer 2 (draggable pin, search box, controls). Keep the props contract:
 * call onChange({ lat, lng, address }) whenever the pin moves; render `value` as the pin.
 */
const BOUNDS = { north: 33.92, south: 33.87, west: 35.46, east: 35.52 }; // around Beirut

export function MapPickerSurface({ value, onChange }: MapPickerSurfaceProps) {
  function handleClick(e: React.MouseEvent<HTMLButtonElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    onChange({
      lat: +(BOUNDS.north - y * (BOUNDS.north - BOUNDS.south)).toFixed(5),
      lng: +(BOUNDS.west + x * (BOUNDS.east - BOUNDS.west)).toFixed(5),
      address: "Pinned location, Beirut",
    });
  }
  const pin = value && {
    left: `${((value.lng - BOUNDS.west) / (BOUNDS.east - BOUNDS.west)) * 100}%`,
    top: `${((BOUNDS.north - value.lat) / (BOUNDS.north - BOUNDS.south)) * 100}%`,
  };
  return (
    <button
      type="button" onClick={handleClick} aria-label="Map placeholder: click to place the pin"
      className="relative block h-72 w-full cursor-crosshair overflow-hidden rounded-xl bg-[#EDEAE3] sm:h-80"
    >
      <span className="absolute inset-y-0 left-0 w-1/4 bg-[#A9D3F0]" aria-hidden />
      <span className="absolute inset-0 bg-[linear-gradient(#fff_2px,transparent_2px),linear-gradient(90deg,#fff_2px,transparent_2px)] bg-[length:64px_64px] opacity-80" aria-hidden />
      <span className="absolute left-3 top-3 rounded-lg bg-white px-3 py-1.5 text-small shadow">Click the map to place the pin</span>
      {pin && <MapPin className="absolute size-9 -translate-x-1/2 -translate-y-full fill-cone text-white drop-shadow" style={pin} aria-hidden />}
    </button>
  );
}
