import type {
  PublicReportStatus,
  ReportCategory,
} from "./types";

/** Lebanon, used for the initial "whole country" view. */
export const LEBANON_BOUNDS = {
  north: 34.69,
  south: 33.05,
  east: 36.62,
  west: 35.1,
} as const;

/** Soft limit so visitors can't pan far away from Lebanon. */
export const LEBANON_RESTRICTION = {
  north: 35.4,
  south: 32.6,
  east: 37.2,
  west: 34.4,
} as const;

/** Zoom used when focusing a single report from the list. */
export const FOCUS_ZOOM = 15;

/**
 * Category metadata. `color` is only used for the category's own accents.
 * (Map pins are coloured by STATUS, like the design system's "Map markers".)
 */
export const CATEGORY_META: Record<
  ReportCategory,
  { label: string; plural: string; color: string }
> = {
  pothole: { label: "Potholes", plural: "Potholes", color: "#E0582A" },
  streetlight: {
    label: "Broken Streetlights",
    plural: "Broken streetlights",
    color: "#D98A06",
  },
  road: { label: "Damaged Roads", plural: "Damaged roads", color: "#4B5565" },
  garbage: {
    label: "Overflowing Garbage",
    plural: "Overflowing garbage",
    color: "#1E7A46",
  },
  water: { label: "Water Leaks", plural: "Water leaks", color: "#1D5FD1" },
  other: {
    label: "Other Infrastructure Issues",
    plural: "Other issues",
    color: "#667085",
  },
};

/**
 * Status badges (design system: dot + label so status never relies on colour
 * alone). `pill` classes are literal strings so Tailwind can see them;
 * `color` is the matching map-pin colour.
 */
export const STATUS_META: Record<
  PublicReportStatus,
  { label: string; pill: string; color: string }
> = {
  approved: {
    label: "Approved",
    pill: "bg-[color:var(--teal-soft)] text-[color:var(--teal)]",
    color: "#0E7C86",
  },
  in_progress: {
    label: "In Progress",
    pill: "bg-[color:var(--amber-soft)] text-[color:var(--amber-ink)]",
    color: "#D98A06",
  },
  resolved: {
    label: "Resolved",
    pill: "bg-[color:var(--green-soft)] text-[color:var(--green-ink)]",
    color: "#1E7A46",
  },
};
