/**
 * Photos for the starter reports (`npm run reports:add`, also used by `npm run seed -- --demo`). Every report and every piece of repair
 * evidence has its own photo, chosen to match its category. All are freely licensed photos from
 * Wikimedia Commons; the credits are in scripts/report-photos/CREDITS.md.
 *
 * The first run downloads each photo once into scripts/report-photos/<key>.jpg and uses that copy from
 * then on (commit the folder and it works offline). Must not import next/*.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { ReportCategory } from "@/features/reports/types";

export interface ReportPhoto {
  /** File name on Wikimedia Commons (without "File:"). */
  file: string;
  author: string;
  license: string;
}

const photo = (file: string, author: string, license: string): ReportPhoto => ({ file, author, license });

/** Keyed by report id in reports-data.ts; repair evidence photos are keyed `ev-<report id>`. */
export const REPORT_PHOTOS: Record<string, ReportPhoto> = {
  // ---------- Potholes ----------
  "r-1002": photo("A pothole in Dilova Street in Kyiv.jpg", "Роман Рябенко", "CC0"),
  "r-1007": photo("Pothole in Glendish Road N17.jpg", "Alan Stanton", "CC BY-SA 2.0"),
  "r-1101": photo("Newport Whitepit Lane pot holes.JPG", "Editor5807", "CC BY 3.0"),
  "r-1201": photo("Potholes - at the junction of Philip Lane N15 and Mount Pleasant Road N17.jpg", "Alan Stanton", "CC BY-SA 2.0"),
  "r-1303": photo("Pothole in Villeray, Montréal.jpg", "Miguel Tremblay", "Public domain"),
  "r-1404": photo("Nasty pothole in the middle of Virginia Avenue.jpg", "Ser Amantio di Nicolao", "CC BY-SA 4.0"),
  "r-1501": photo("Pothole in Potomac after rain.jpg", "Ser Amantio di Nicolao", "CC BY-SA 4.0"),
  "r-1604": photo("Pothole in an asphalt pavement.jpg", "Frankie Fouganthin", "CC BY-SA 4.0"),
  "r-9001": photo("A photo of a pothole 2021-07-11.jpg", "Thomas Booker (CoderThomasB)", "CC BY-SA 4.0"),
  "r-9006": photo("Marked Pothole.jpg", "Prosthetic Head", "CC BY-SA 4.0"),

  // ---------- Damaged roads ----------
  "r-1005": photo("Cracked Asphalt Road and Landslide Damage Caused by Natural Disaster with Traffic Officer Regulating Transportation.jpg", "Tsauri edogawa16", "CC0"),
  "r-1105": photo("Spurrillen an der Bockenheimer Landstraße.jpg", "ManuelB701", "CC0"),
  "r-1203": photo("Detail of Badly Broken Pavement.jpg", "Alan Stanton", "CC BY-SA 2.0"),
  "r-1402": photo("Pot Holes and Patch Repairs on the Roads, Sheffield - geograph.org.uk - 3807006.jpg", "Andrew Tryon", "CC BY-SA 2.0"),
  "r-1601": photo("Uszkodzona nawierzchnia w Ustce 02.jpg", "Klapka paradaja", "CC BY 4.0"),
  "r-9010": photo("Acera quebrada de concreto no reparada en Maracay, Venezuela.jpg", "Bobjgalindo", "CC BY 4.0"),
  "r-9005": photo("Uhlerborn - Fahrbahnverengung an der Lennebergstraße.jpg", "ManuelB701", "CC0"),

  // ---------- Streetlights ----------
  "r-1001": photo("Straßenlaterne kaputt. (2025-01-23).jpg", "Unregistrierter Nutzer", "CC BY-SA 4.0"),
  "r-1006": photo("CP 11 G - Dayburner.jpg", "Alan Stanton", "CC BY-SA 2.0"),
  "r-1103": photo("Broken lamp post, Verhorechye.jpg", "Дмитрий Cкляренко", "CC BY 3.0"),
  "r-1205": photo("Night view of Brookvale Drive, Singapore.jpg", "Sgconlaw", "CC BY-SA 4.0"),
  "r-1301": photo("Foggy night at the parking lot.jpg", "W.carter", "CC BY-SA 4.0"),
  "r-1502": photo("Hurricane Helene, Valdosta, damaged lamp post and fallen bricks, E Hill Ave.jpg", "Mjrmtg", "CC0"),
  "r-1603": photo("Small HPS street lamp.jpg", "Bidgee", "CC BY 3.0"),
  "r-9008": photo("Water inside streetlamp.JPG", "Dmitry G", "Public domain"),

  // ---------- Garbage ----------
  "r-1003": photo("Sclater Street overflowing wheeled dumpster graffiti defaced Tower Hamlets London England.jpg", "Acabashi", "CC BY-SA 4.0"),
  "r-1102": photo("Overflowing Bin Talpiot 01.jpg", "SuperJew", "CC BY-SA 3.0"),
  "r-1202": photo("Huelga del servicio de recogida de basuras - 2025 - Calle de Antonio Maura - Madrid 01.jpg", "Javier Perez Montes", "CC BY-SA 4.0"),
  "r-1302": photo("Trash overflow (3049787072).jpg", "Peretz Partensky", "CC BY-SA 2.0"),
  "r-1403": photo("Pile of garbage (8372997400).jpg", "Fredrik Rubensson", "CC BY-SA 2.0"),
  "r-1602": photo("Overflowing Bin Talpiot 02.jpg", "SuperJew", "CC BY-SA 3.0"),
  "r-9002": photo("Garbagestrike7762.JPG", "יעקב", "CC BY-SA 3.0"),
  "r-9007": photo("Huelga del servicio de recogida de basuras - 2025 - Calle del Oso - Madrid 01.jpg", "Javier Perez Montes", "CC BY-SA 4.0"),

  // ---------- Water leaks ----------
  "r-1004": photo("2020 White Plains Water Main Break 20200810 (1).jpg", "SVTCobra", "CC BY-SA 4.0"),
  "r-1104": photo("Water leak in Fortis Green Road, Muswell Hill 03.jpg", "Philafrenzy", "CC BY-SA 4.0"),
  "r-1204": photo("Burst Water Main in Melbourne July 2019.jpg", "Nickw25", "CC BY-SA 4.0"),
  "r-1401": photo("Flow from leaking water pipe in Churchland Lane, Sedlescombe - geograph.org.uk - 7250470.jpg", "Patrick Roper", "CC BY-SA 2.0"),
  "r-1504": photo("Broken fire hydrant leak high-pressure water spout (2023, Vero Beach, Florida) 01.jpg", "Kiran891", "CC BY-SA 4.0"),
  "r-9004": photo("Leaking water main - Pardown - geograph.org.uk - 7892983.jpg", "Mr Ignavy", "CC BY-SA 2.0"),
  "r-9009": photo("Water leak by Newton Road - geograph.org.uk - 6841695.jpg", "Derek Harper", "CC BY-SA 2.0"),

  // ---------- Other ----------
  "r-1008": photo("Arctic front storms through Alaska, leaves a mess 120905-F-LK329-272.jpg", "Staff Sgt. Robert Barnett (U.S. Air Force)", "Public domain"),
  "r-1009": photo("Open Manhole and Cover Mid-City New Orleans.jpg", "Bart Everson", "CC BY 2.0"),
  "r-1106": photo("FEMA - 34187 - knocked over speed limit sign Polk County Arkansas.jpg", "Leif Skoogfors (FEMA)", "Public domain"),
  "r-1503": photo("Big broken branches block the sidewalk and the road (50955960583).jpg", "Oregon Department of Transportation", "CC BY 2.0"),
  "r-9003": photo("Open Manhole - New Orleans September 2020.jpg", "Bart Everson", "CC BY 2.0"),

  // ---------- Repair evidence (after photos) ----------
  "ev-r-1001": photo("Lamppost at night.jpg", "Jess Mann", "CC BY-SA 4.0"),
  "ev-r-1004": photo("Road repairs after water main leak - geograph.org.uk - 6291548.jpg", "Chris Morgan", "CC BY-SA 2.0"),
  "ev-r-1006": photo("Lamp post at night.jpeg", "Ahaiman", "CC BY-SA 4.0"),
  "ev-r-1103": photo("Starý Smokovec town hall evening 2023 1.jpg", "MarkBA", "CC BY-SA 4.0"),
  "ev-r-1203": photo("Re-laying the broken pavements in Circular Road.jpg", "Alan Stanton", "CC BY-SA 2.0"),
  "ev-r-1302": photo("Streetsweeper CN100 Sinder.jpg", "Ponchitos at English Wikipedia", "CC BY-SA 3.0"),
};

/** Used only if a photo is neither cached nor downloadable (for example, offline test runs). */
const FALLBACK: Partial<Record<ReportCategory, string>> = {
  pothole: "images/reports/pothole.jpg",
  road: "images/reports/pothole.jpg",
  streetlight: "images/reports/streetlight.jpg",
  garbage: "images/reports/garbage.jpg",
};

export const REPORT_PHOTO_DIR = path.join(process.cwd(), "scripts", "report-photos");

export const commonsPage = (p: ReportPhoto) => `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(p.file.replaceAll(" ", "_"))}`;

async function download(p: ReportPhoto): Promise<Buffer> {
  // 1280 px wide is plenty: the app stores at most 1600 px on the longest side.
  const url = `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(p.file)}?width=1280`;
  const response = await fetch(url, {
    headers: { "User-Agent": "BaladEye-seed/1.0 (https://github.com/Fatima-farhat1/techtalks_baladEye)" },
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
}

/**
 * The photo bytes for a report (`r-1001`) or its evidence (`ev-r-1001`): the cached copy,
 * else a fresh download (which is then cached), else the generic category photo, else null.
 */
export async function reportPhotoData(key: string, category: ReportCategory): Promise<Buffer | null> {
  const entry = REPORT_PHOTOS[key];
  if (entry) {
    const cached = path.join(REPORT_PHOTO_DIR, `${key}.jpg`);
    try {
      return await readFile(cached);
    } catch {
      /* Not cached yet. */
    }
    if (process.env.SEED_OFFLINE !== "1") {
      try {
        const data = await download(entry);
        await mkdir(REPORT_PHOTO_DIR, { recursive: true });
        await writeFile(cached, data);
        return data;
      } catch (error) {
        console.warn(`Could not download the photo for ${key} (${error instanceof Error ? error.message : error}); using a generic one.`);
      }
    }
  }
  const fallback = FALLBACK[category];
  return fallback ? readFile(path.join(process.cwd(), "public", fallback)) : null;
}
