import { STATUS_META } from "../constants";
import { ICON_MARKUP } from "./icons";
import type { PublicReportStatus, ReportCategory } from "../types";

/**
 * Map pin (design system "Map markers"): a teardrop coloured by STATUS
 * (Approved teal, In Progress amber, Resolved green) with a white centre.
 * The SELECTED pin is larger and shows the category icon.
 * Built as an SVG string because Google Maps markers take an image URL.
 * The pin TIP is at (18, 46) of the 36x50 canvas.
 */
const W = 36;
const H = 50;
const TIP = { x: 18, y: 46 };
const SELECTED_SCALE = 1.3;

export function pinSvg(
  category: ReportCategory,
  status: PublicReportStatus,
  selected: boolean,
): string {
  const c = STATUS_META[status].color;
  const centre = selected
    ? `<circle cx="18" cy="19" r="9.5" fill="#fff"/>` +
      `<svg x="11" y="12" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${ICON_MARKUP[category]}</svg>`
    : `<circle cx="18" cy="19" r="5" fill="#fff"/>`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">` +
    `<ellipse cx="${TIP.x}" cy="${TIP.y}" rx="9" ry="3" fill="#12233F" opacity=".2"/>` +
    `<path d="M18 46S3 32 3 19a15 15 0 0 1 30 0c0 13-15 27-15 27z" fill="${c}" stroke="#fff" stroke-width="2"/>` +
    centre +
    `</svg>`
  );
}

/** Pixel height of a pin (used to place the preview popup above it). */
export const pinHeight = (selected: boolean) =>
  Math.round(TIP.y * (selected ? SELECTED_SCALE : 1));

/** Icon definition for `new google.maps.Marker({ icon })`. Call after Maps has loaded. */
export function markerIcon(
  category: ReportCategory,
  status: PublicReportStatus,
  selected: boolean,
): google.maps.Icon {
  const s = selected ? SELECTED_SCALE : 1;
  return {
    url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(pinSvg(category, status, selected))}`,
    scaledSize: new google.maps.Size(Math.round(W * s), Math.round(H * s)),
    anchor: new google.maps.Point(Math.round(TIP.x * s), Math.round(TIP.y * s)),
  };
}
