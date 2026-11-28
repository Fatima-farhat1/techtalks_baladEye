"use client";

import { useState } from "react";
import { AlertTriangle, Check, LocateFixed, MapPin } from "lucide-react";
import { MapPickerSurface } from "@/components/maps/MapPickerSurface";
import { Button, Modal } from "@/components/ui";
import { formatCoords } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { LocationValue } from "@/types";

interface Props { value: LocationValue | null; onChange: (v: LocationValue) => void; error?: string }

export function LocationPicker({ value, onChange, error }: Props) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<LocationValue | null>(value);
  const [geoError, setGeoError] = useState<string | null>(null);

  function openModal() { setDraft(value); setGeoError(null); setOpen(true); }
  function useMyLocation() {
    setGeoError(null);
    navigator.geolocation?.getCurrentPosition(
      (p) => setDraft({ lat: +p.coords.latitude.toFixed(5), lng: +p.coords.longitude.toFixed(5), address: "My current location" }),
      () => setGeoError("We couldn't get your location. Allow location access or place the pin on the map."),
    ) ?? setGeoError("Your browser doesn't support location.");
  }
  function confirm() { if (draft) { onChange(draft); setOpen(false); } }

  return (
    <div>
      <div className={cn("flex flex-col items-start justify-between gap-3 rounded-xl border p-4 sm:flex-row sm:items-center", error ? "border-status-rejected/60 bg-status-rejected/5" : "border-line bg-paper/50")}>
        <div className="flex items-start gap-3">
          <MapPin className={cn("mt-0.5 size-5 shrink-0", value ? "text-cone" : "text-muted")} aria-hidden />
          {value ? (
            <div>
              <p className="font-bold">{value.address}</p>
              <p className="font-mono text-small font-normal text-muted">{formatCoords(value.lat, value.lng)}</p>
            </div>
          ) : <p className="text-sm font-semibold">No location selected yet</p>}
        </div>
        <Button variant="secondary" size="sm" leftIcon={<MapPin className="size-4" />} onClick={openModal}>{value ? "Change Location" : "Select Location"}</Button>
      </div>
      {error && <p role="alert" className="mt-2 flex items-center gap-1.5 text-small text-status-rejected"><AlertTriangle className="size-3.5" aria-hidden /> {error}</p>}

      <Modal
        open={open} onClose={() => setOpen(false)} size="lg" title="Select location"
        description="Click the map or drag the pin. The pin marks exactly where the problem is."
        footer={<><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button variant="secondary" disabled={!draft} leftIcon={<Check className="size-4" />} onClick={confirm}>Confirm Location</Button></>}
      >
        <MapPickerSurface value={draft} onChange={setDraft} />
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <MapPin className="mt-0.5 size-5 text-cone" aria-hidden />
            {draft ? <div><p className="font-bold">{draft.address}</p><p className="font-mono text-small font-normal text-muted">{formatCoords(draft.lat, draft.lng)}</p></div> : <p className="text-sm font-normal text-muted">Place the pin to see the coordinates.</p>}
          </div>
          <Button variant="ghost" size="sm" leftIcon={<LocateFixed className="size-4" />} onClick={useMyLocation}>Use My Location</Button>
        </div>
        {geoError && <p role="alert" className="mt-2 text-small text-status-rejected">{geoError}</p>}
      </Modal>
    </div>
  );
}
