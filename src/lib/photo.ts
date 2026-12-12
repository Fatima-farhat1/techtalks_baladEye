/** A smaller copy of an app photo (`/api/reports/...`) for lists and thumbnails; others pass through. */
export function sized(url: string | null | undefined, width: 160 | 480 | 960) {
  if (!url || !url.startsWith("/api/reports/")) return url ?? undefined;
  return `${url}${url.includes("?") ? "&" : "?"}w=${width}`;
}
