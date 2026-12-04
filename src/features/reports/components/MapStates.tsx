"use client";

import { Icon } from "./Icon";
import { T } from "@/lib/i18n/T";

/** Shown while the Google Maps script loads. */
export function MapLoading() {
  return (
    <div
      role="status"
      className="absolute inset-0 z-10 grid place-items-center bg-[color:var(--map-land)]"
    >
      <div className="flex items-center gap-2.5 rounded-full bg-[color:var(--surface)] px-4 py-2 text-[13px] font-semibold [box-shadow:var(--shadow)]">
        <span
          aria-hidden="true"
          className="size-4 animate-spin rounded-full border-2 border-[color:var(--line)] border-t-[color:var(--terra)] motion-reduce:animate-none"
        />
        <T>{"Loading map…"}</T>
      </div>
    </div>
  );
}

export type MapUnavailableReason = "missing-key" | "load-failed" | "auth-failed";

const DEV_HINTS: Record<MapUnavailableReason, string> = {
  "missing-key":
    "NEXT_PUBLIC_GOOGLE_MAPS_API_KEY is not set. Add it to .env.local and restart `npm run dev`.",
  "load-failed":
    "The Google Maps script failed to load. Check your network and that the Maps JavaScript API is enabled.",
  "auth-failed":
    "Google rejected the API key. Check the key, its HTTP referrer restrictions (localhost:3000 must be allowed) and that billing is enabled.",
};

/** Replaces the map when Google Maps can't be used. The list keeps working. */
export function MapUnavailable({ reason }: { reason: MapUnavailableReason }) {
  return (
    <div
      role="alert"
      className="grid size-full place-items-center bg-[color:var(--map-land)] p-6 text-center"
    >
      <div className="max-w-sm">
        <span className="mx-auto grid size-12 place-items-center rounded-full bg-[color:var(--terra-soft)] text-[color:var(--terra-ink)]">
          <Icon name="pin" size={24} />
        </span>
        <p className="mt-3 text-[18px] font-bold"><T>{"The map isn't available right now"}</T></p>
        <p className="mt-1 text-[14.5px] text-[color:var(--muted)]">
          <T>{"You can still browse every report in the list and open its details."}</T>
        </p>
        {process.env.NODE_ENV !== "production" && (
          <p className="mt-4 rounded-[var(--r-sm)] bg-[color:var(--amber-soft)] px-3 py-2 text-left text-[13px] font-semibold text-[color:var(--amber-ink)]">
            {/* i18n-ignore: shown only in development */}
            Dev hint: {DEV_HINTS[reason]}
          </p>
        )}
      </div>
    </div>
  );
}

/** Shown on top of the map when the active filters match nothing. */
export function MapEmpty({ onClear }: { onClear?: () => void }) {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-6 z-10 flex justify-center px-4">
      <div className="pointer-events-auto flex items-center gap-3 rounded-[var(--r-sm)] bg-[color:var(--surface)] py-2 pl-4 pr-2 text-[14px] font-semibold [box-shadow:var(--shadow)]">
        <T>{"No reports match these filters"}</T>
        {onClear && (
          <button
            type="button"
            onClick={onClear}
            className="rounded-[var(--r-sm)] bg-[color:var(--brand)] px-3 py-1.5 text-[13px] font-semibold text-[color:var(--on-brand)]"
          >
            <T>{"Clear filters"}</T>
          </button>
        )}
      </div>
    </div>
  );
}
