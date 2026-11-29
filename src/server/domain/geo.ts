/** Location rules for reports (TB-72). */
import { LEBANON_BOUNDS } from "@/features/reports/constants";

/**
 * Bounding box around Lebanon (same box the public map opens on). It is a
 * rectangle, so it also accepts some points just across the border.
 */
export function isInLebanon(latitude: number, longitude: number) {
  const { north, south, east, west } = LEBANON_BOUNDS;
  return latitude >= south && latitude <= north && longitude >= west && longitude <= east;
}

const CITY_CENTRES: Array<[city: string, latitude: number, longitude: number]> = [
  ["Beirut", 33.8938, 35.5018],
  ["Baabda", 33.8339, 35.5442],
  ["Metn", 33.8942, 35.57],
  ["Tripoli", 34.4367, 35.8497],
  ["Sidon", 33.5571, 35.3729],
  ["Tyre", 33.2705, 35.2038],
  ["Zahle", 33.8468, 35.902],
  ["Nabatieh", 33.3779, 35.4839],
];
const MAX_CITY_DISTANCE_KM = 15;
const KM_PER_DEGREE = 111.32;

/**
 * City used by the public location filter and to suggest a municipality: the
 * nearest known centre within 15 km, otherwise "Lebanon". The address text from
 * the browser is free text, so it is not trusted for this.
 */
export function cityFromCoordinates(latitude: number, longitude: number): string {
  const shrink = Math.cos((latitude * Math.PI) / 180);
  let nearest = "Lebanon";
  let best = MAX_CITY_DISTANCE_KM;
  for (const [city, lat, lng] of CITY_CENTRES) {
    const km = KM_PER_DEGREE * Math.hypot(latitude - lat, (longitude - lng) * shrink);
    if (km <= best) {
      best = km;
      nearest = city;
    }
  }
  return nearest;
}
