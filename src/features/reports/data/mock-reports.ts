import type { ReportCategory, ReportRecord, ReportStatus } from "../types";

/**
 * MOCK DATA ONLY. Replace `loadReportRecords()` in `reports.service.ts` with a
 * real MongoDB query and delete this file. Nothing in the UI imports it.
 *
 * Includes a few pending / under_review / rejected records on purpose, to prove
 * they never reach the public pages.
 */

const IMG = {
  pothole: "/images/reports/pothole.jpg",
  streetlight: "/images/reports/streetlight.jpg",
  garbage: "/images/reports/garbage.jpg",
} as const;

type Row = [
  id: string,
  category: ReportCategory,
  title: string,
  description: string,
  image: string | null,
  lat: number,
  lng: number,
  locationName: string,
  city: string,
  status: ReportStatus,
  submittedAt: string,
];

const rows: Row[] = [
  // ---------- Beirut ----------
  ["r-1001", "streetlight", "Streetlight out on Bliss Street", "The streetlight in front of the bakery has been off for over a week. After 7pm the sidewalk is completely dark and people walk on the road.", IMG.streetlight, 33.8997, 35.4808, "Bliss Street, Hamra", "Beirut", "in_progress", "2026-11-12"],
  ["r-1002", "pothole", "Deep pothole at Sassine Square", "A deep pothole opened after last week's rain. Two scooters have already slipped on it. It fills with water, so it is hard to see at night.", IMG.pothole, 33.889, 35.517, "Sassine Square, Achrafieh", "Beirut", "approved", "2026-11-19"],
  ["r-1003", "garbage", "Garbage piling up on the Vendome stairs", "The bins have not been collected since Friday. Bags are spilling onto the stairs and cats are tearing them open.", IMG.garbage, 33.8978, 35.5253, "Armenia Street, Mar Mikhael", "Beirut", "approved", "2026-11-22"],
  ["r-1004", "water", "Water running down Rashid Karami Street", "Clean water has been running down the street since the morning. The puddle now reaches the pedestrian crossing.", null, 33.88, 35.487, "Rashid Karami Street, Verdun", "Beirut", "in_progress", "2026-11-20"],
  ["r-1005", "road", "Collapsed asphalt near Mazraa", "A section of the road edge has collapsed and cars are swerving into the next lane to avoid it.", null, 33.8696, 35.5127, "Mazraa main road", "Beirut", "approved", "2026-11-08"],
  ["r-1006", "streetlight", "Dark stretch on Gouraud Street", "Three lamps in a row were off. Fixed by the municipality, thank you.", IMG.streetlight, 33.8938, 35.5135, "Gouraud Street, Gemmayzeh", "Beirut", "resolved", "2026-10-02"],
  ["r-1007", "pothole", "Pothole on Badaro main street", "Large pothole at the corner by the cafe. It has now been filled and levelled.", IMG.pothole, 33.8735, 35.5185, "Badaro main street", "Beirut", "resolved", "2026-10-15"],
  ["r-1008", "other", "Fallen traffic sign on the corner", "The stop sign was knocked over and is lying on the sidewalk. Cars from the side street do not slow down.", null, 33.9013, 35.4743, "Manara, Ras Beirut", "Beirut", "approved", "2026-11-17"],

  // ---------- Baabda ----------
  ["r-1101", "pothole", "Potholes along the Baabda road", "Several potholes in a row on the climb to the Presidential Palace road. Drivers brake hard and swerve.", IMG.pothole, 33.8335, 35.544, "Baabda main road", "Baabda", "approved", "2026-11-14"],
  ["r-1102", "garbage", "Overflowing containers near the municipality", "Containers have been overflowing for several days and the smell is reaching nearby homes.", IMG.garbage, 33.833, 35.5456, "Near Baabda Municipality", "Baabda", "approved", "2026-11-18"],
  ["r-1103", "streetlight", "Broken lamp posts in Hazmieh", "Two lamp posts at the roundabout are dark after dusk, which makes crossing dangerous.", IMG.streetlight, 33.8338, 35.5384, "Mar Takla roundabout, Hazmieh", "Baabda", "in_progress", "2026-11-05"],
  ["r-1104", "water", "Water leak on the Hadath main road", "A pipe is leaking at the edge of the road and the asphalt is starting to crack around it.", null, 33.818, 35.531, "Hadath main road", "Baabda", "approved", "2026-11-21"],
  ["r-1105", "road", "Cracked road surface in Yarze", "Long cracks across both lanes. After the rain, pieces of asphalt are coming loose.", null, 33.85, 35.54, "Yarze road", "Baabda", "in_progress", "2026-10-28"],

  // ---------- Tripoli ----------
  ["r-1201", "pothole", "Pothole by the Al-Tal clock tower", "Taxis swerve around it and it causes a small traffic jam every morning.", IMG.pothole, 34.4367, 35.8336, "Al-Tal Square", "Tripoli", "approved", "2026-11-16"],
  ["r-1202", "garbage", "Uncollected garbage on the Mina seafront", "Bags have piled up next to the seafront benches and are blowing onto the road.", IMG.garbage, 34.4533, 35.812, "Mina seafront", "Tripoli", "approved", "2026-11-11"],
  ["r-1203", "road", "Broken pavement near the old souk", "Slabs are broken and uneven on the main walking route. Hard to pass with a stroller.", null, 34.4358, 35.8446, "Old souk, Tripoli", "Tripoli", "in_progress", "2026-11-01"],
  ["r-1204", "water", "Burst pipe in Abu Samra", "A burst pipe flooded the street. The Water Establishment repaired it and the road is dry again.", null, 34.4285, 35.848, "Abu Samra", "Tripoli", "resolved", "2026-10-20"],
  ["r-1205", "streetlight", "Streetlights out near the International Fair", "A long stretch of lamps is out. Pedestrians walk on the road in the dark.", IMG.streetlight, 34.433, 35.8187, "Near the Rashid Karami Fair", "Tripoli", "approved", "2026-11-23"],

  // ---------- Sidon ----------
  ["r-1301", "streetlight", "Streetlights out along the old souk road", "Three lamps in a row are off. The road to the souk is very dark in the evening.", IMG.streetlight, 33.5611, 35.373, "Old Souk, Sidon", "Sidon", "approved", "2026-11-20"],
  ["r-1302", "garbage", "Overflowing bins by the Sea Castle corniche", "The bins were overflowing all weekend and gulls are spreading the rubbish.", IMG.garbage, 33.5658, 35.3684, "Corniche, near the Sea Castle", "Sidon", "in_progress", "2026-11-09"],
  ["r-1303", "pothole", "Pothole on Riad El Solh Street", "A wide pothole in the right lane. It has been patched.", IMG.pothole, 33.56, 35.375, "Riad El Solh Street", "Sidon", "resolved", "2026-10-25"],

  // ---------- Tyre ----------
  ["r-1401", "water", "Water leak near the roundabout", "Water has been leaking onto the road for days and a muddy pool has formed.", null, 33.273, 35.2, "Tyre roundabout", "Tyre", "approved", "2026-11-18"],
  ["r-1402", "road", "Damaged road by the harbour", "Deep ruts and broken edges along the road next to the harbour, used daily by trucks.", null, 33.2733, 35.193, "Tyre harbour road", "Tyre", "in_progress", "2026-11-06"],
  ["r-1403", "garbage", "Garbage on the Al-Mina beach path", "Rubbish has been left along the walking path since the weekend.", IMG.garbage, 33.276, 35.192, "Al-Mina beach path", "Tyre", "approved", "2026-11-22"],
  ["r-1404", "pothole", "Pothole on the coastal road", "A pothole on the coastal road was repaired this month.", IMG.pothole, 33.265, 35.202, "Tyre coastal road", "Tyre", "resolved", "2026-10-10"],

  // ---------- Zahle ----------
  ["r-1501", "pothole", "Pothole near the Berdawni bridge", "A pothole at the bridge approach damages tyres, especially at the evening rush hour.", IMG.pothole, 33.847, 35.9015, "Berdawni bridge", "Zahle", "approved", "2026-11-13"],
  ["r-1502", "streetlight", "Broken lights on Wadi el Arayesh", "Several lamps along the restaurant strip are broken. The street is dark at night.", IMG.streetlight, 33.849, 35.899, "Wadi el Arayesh", "Zahle", "in_progress", "2026-11-03"],
  ["r-1503", "other", "Fallen tree branch blocking the sidewalk", "A large branch came down in the wind and blocks the whole sidewalk.", null, 33.846, 35.895, "Zahle city centre", "Zahle", "approved", "2026-11-21"],
  ["r-1504", "water", "Leak on the Maallaqa main street", "A leaking valve was replaced and the street is dry again.", null, 33.8465, 35.889, "Maallaqa main street", "Zahle", "resolved", "2026-10-18"],

  // ---------- Nabatieh ----------
  ["r-1601", "road", "Collapsed road edge near the souk", "The road edge has collapsed next to the souk and shoppers are walking in the lane.", null, 33.3785, 35.483, "Nabatieh souk", "Nabatieh", "approved", "2026-11-15"],
  ["r-1602", "garbage", "Uncollected garbage at Hay el Sarayi", "Garbage has not been collected for four days and containers are overflowing.", IMG.garbage, 33.377, 35.485, "Hay el Sarayi", "Nabatieh", "in_progress", "2026-11-07"],
  ["r-1603", "streetlight", "Streetlights out on the main road", "A run of streetlights is out, making the main road unsafe after sunset.", IMG.streetlight, 33.38, 35.487, "Nabatieh main road", "Nabatieh", "approved", "2026-11-19"],
  ["r-1604", "pothole", "Pothole near the municipal park", "A pothole at the park entrance has been filled.", IMG.pothole, 33.376, 35.481, "Near the municipal park", "Nabatieh", "resolved", "2026-10-12"],

  // ---------- NOT public (must never be shown) ----------
  ["r-9001", "pothole", "Pothole in Hamra (awaiting review)", "Submitted today. Not yet reviewed by the municipality.", IMG.pothole, 33.8959, 35.4829, "Hamra Street", "Beirut", "pending", "2026-11-24"],
  ["r-9002", "garbage", "Garbage in Tripoli (under review)", "Being checked by a municipality officer.", IMG.garbage, 34.44, 35.83, "Tripoli", "Tripoli", "under_review", "2026-11-23"],
  ["r-9003", "other", "Duplicate report (rejected)", "Rejected as a duplicate of another report.", null, 33.5611, 35.3745, "Sidon", "Sidon", "rejected", "2026-11-10"],
  ["r-9004", "water", "Leak in Zahle (pending)", "Waiting to be reviewed.", null, 33.8497, 35.9018, "Zahle", "Zahle", "pending", "2026-11-24"],
  ["r-9006", "pothole", "Pothole in front of Spinneys entrance", "The pothole is about 60 cm wide and deep enough to hit the wheel rim. It is in the right lane right in front of the Spinneys entrance.", IMG.pothole, 33.8994, 35.4822, "Abdel Aziz Street, Hamra", "Beirut", "under_review", "2026-11-25"],
  ["r-9007", "garbage", "Bins not collected for 6 days", "Bags are piling up around the bins and spilling onto the sidewalk. The smell is getting worse every day.", IMG.garbage, 33.9025, 35.5198, "Dekwaneh main road", "Metn", "pending", "2026-11-25"],
  ["r-9008", "streetlight", "Streetlight out at a dark corner", "The lamp at the corner of the school street has been off for three weeks. Children walk home in the dark.", IMG.streetlight, 33.8975, 35.5262, "Mar Mikhael corner", "Beirut", "pending", "2026-11-25"],
  ["r-9009", "water", "Water leaking from a valve box", "Water is leaking from the valve box and running along the curb all day.", null, 33.8961, 35.4835, "Hamra, Beirut", "Beirut", "pending", "2026-11-26"],
  ["r-9010", "road", "Road edge crumbling near the school", "The edge of the road is breaking away next to the school bus stop.", null, 33.5622, 35.3742, "Old Saida Road", "Sidon", "under_review", "2026-11-24"],
  ["r-9005", "road", "Road damage in Tyre (under review)", "Being checked by a municipality officer.", null, 33.2705, 35.1968, "Tyre", "Tyre", "under_review", "2026-11-22"],
];

const REPORTERS = ["Rana Haddad", "Ziad Khoury", "Hadi Saad", "Maya Karam", "Lara Nasr", "Omar Idriss", "Elie Rahme"];

export const MOCK_REPORT_RECORDS: ReportRecord[] = rows.map(
  ([id, category, title, description, imageUrl, latitude, longitude, locationName, city, status, date]) => ({
    id,
    category,
    title,
    description,
    imageUrl,
    latitude,
    longitude,
    locationName,
    city,
    status,
    submittedAt: `${date}T09:00:00+02:00`,
    // Private data on purpose: proves `toPublicReport` strips it.
    reporter: { id: `u-${id}`, name: REPORTERS[Number(id.slice(-2)) % REPORTERS.length], phone: "+961 00 000 000" },
  }),
);
