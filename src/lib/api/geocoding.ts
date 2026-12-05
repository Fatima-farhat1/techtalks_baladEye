/** Geoapify browser key; requests happen only on search or a finished pin movement. */
const key = process.env.NEXT_PUBLIC_GEOAPIFY_KEY;
export interface GeocodedPlace { lat: number; lon: number; formatted: string }

async function geocode(path: string, query: Record<string, string>, signal?: AbortSignal): Promise<GeocodedPlace | null> {
  if (!key) return null;
  const params = new URLSearchParams({ ...query, apiKey: key, format: "json", limit: "1" });
  const response = await fetch(`https://api.geoapify.com/v1/geocode/${path}?${params}`, { signal: signal ?? AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error("Location search is unavailable. Place the pin on the map.");
  const data = await response.json() as { results?: GeocodedPlace[] };
  return data.results?.[0] ?? null;
}

export const searchPlace = (text: string, lang: string, signal?: AbortSignal) => geocode("search", { text, lang, filter: "countrycode:lb" }, signal);
export const reversePlace = (lat: number, lon: number, lang: string, signal?: AbortSignal) => geocode("reverse", { lat: String(lat), lon: String(lon), lang }, signal);
