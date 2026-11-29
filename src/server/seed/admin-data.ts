/** Demo evidence and flags, keyed by the demo report ids in the report data. */

export interface DemoEvidence {
  reportId: string;
  submittedBy: string;
  comment: string;
  distanceFromPinM: number;
  submittedAt: string;
  status: "pending" | "approved" | "rejected";
  decision?: { reason?: string; message?: string; at: string };
}

const pending = (reportId: string, submittedBy: string, distanceFromPinM: number, comment: string): DemoEvidence => ({
  reportId,
  submittedBy,
  comment,
  distanceFromPinM,
  submittedAt: "2026-11-26T08:31:00+02:00",
  status: "pending",
});

export const DEMO_EVIDENCE: DemoEvidence[] = [
  pending("r-1001", "Beirut Municipality", 6, "Crew replaced the lamp and the cable this morning. The street is lit again from 17:30."),
  pending("r-1103", "Baabda Municipality", 14, "Both lamp posts at the roundabout were repaired and tested after dusk."),
  pending("r-1302", "Sidon Municipality", 22, "Containers were emptied and the corniche was cleaned. Collection frequency was increased."),
  pending("r-1004", "Beirut Municipality", 11, "Valve repaired by the Water Establishment crew. Street washed."),
  {
    reportId: "r-1203",
    submittedBy: "Tripoli Municipality",
    comment: "Pavement slabs were levelled.",
    distanceFromPinM: 48,
    submittedAt: "2026-11-20T10:12:00+02:00",
    status: "rejected",
    decision: {
      reason: "Photo does not match the location",
      message: "The photo was taken about 50 m from the reported spot. Please send a photo of the damaged section.",
      at: "2026-11-21T09:30:00+02:00",
    },
  },
  {
    reportId: "r-1006",
    submittedBy: "Beirut Municipality",
    comment: "All three lamps replaced.",
    distanceFromPinM: 9,
    submittedAt: "2026-10-04T09:00:00+02:00",
    status: "approved",
    decision: { at: "2026-10-05T10:00:00+02:00" },
  },
];

export const DEMO_FLAGS = [
  { reportId: "r-1004", reason: "Possible duplicate", details: "Looks like the same leak as another report on Rashid Karami Street.", count: 3, flaggedAt: "2026-11-25T12:10:00+02:00", status: "open" as const },
  { reportId: "r-1003", reason: "Photo shows a person", details: "A passer-by is clearly visible in the photo. Please check privacy.", count: 1, flaggedAt: "2026-11-25T18:40:00+02:00", status: "open" as const },
  { reportId: "r-1002", reason: "Wrong location", details: "The pin is placed in the middle of the square, not on the road.", count: 2, flaggedAt: "2026-11-24T09:20:00+02:00", status: "open" as const },
  { reportId: "r-1201", reason: "Already fixed", details: "Pothole was filled two days ago.", count: 1, flaggedAt: "2026-11-23T16:05:00+02:00", status: "dismissed" as const, note: "Checked, still open.", resolvedAt: "2026-11-24T08:00:00+02:00" },
];
