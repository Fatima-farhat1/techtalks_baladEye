import { getRecordStore } from "@/features/reports/data/store";
import type { ReportRecord } from "@/features/reports/types";
import type {
  Assignment,
  HistoryEntry,
  Municipality,
  Rejection,
  RepairEvidence,
  ReportFlag,
} from "../types";

/**
 * MOCK admin data (moderation metadata, flags, municipalities).
 * Lives on globalThis next to the shared report store. Resets when the server
 * restarts. DELETE this file when the real backend is connected.
 */

export const MUNICIPALITIES: Municipality[] = [
  { id: "m-beirut", name: "Beirut Municipality", cities: ["Beirut"] },
  { id: "m-baabda", name: "Baabda Municipality", cities: ["Baabda"] },
  { id: "m-metn", name: "Metn Municipality", cities: ["Metn"] },
  { id: "m-tripoli", name: "Tripoli Municipality", cities: ["Tripoli"] },
  { id: "m-sidon", name: "Sidon Municipality", cities: ["Sidon"] },
  { id: "m-tyre", name: "Tyre Municipality", cities: ["Tyre"] },
  { id: "m-zahle", name: "Zahle Municipality", cities: ["Zahle"] },
  { id: "m-nabatieh", name: "Nabatieh Municipality", cities: ["Nabatieh"] },
  { id: "m-mopwt", name: "Ministry of Public Works and Transport", cities: [] },
];

export interface AdminMeta {
  history: HistoryEntry[];
  rejection?: Rejection;
  assignment?: Assignment;
  evidence?: RepairEvidence;
}

interface AdminStore {
  meta: Map<string, AdminMeta>;
  flags: ReportFlag[];
}

const g = globalThis as unknown as { __baladeyeAdmin?: AdminStore };

const iso = (d: string, t = "09:00") => `${d}T${t}:00+02:00`;

function seedHistory(r: ReportRecord): HistoryEntry[] {
  const day = r.submittedAt.slice(0, 10);
  const h: HistoryEntry[] = [
    { label: "Pending", tone: "neutral", note: `Submitted by ${r.reporter.name}`, at: iso(day) },
  ];
  if (r.status === "pending") return h;
  h.push({ label: "Under review", tone: "info", note: "Opened for review", at: iso(day, "10:05") });
  if (r.status === "under_review") return h;
  if (r.status === "rejected") {
    h.push({ label: "Rejected", tone: "bad", note: "Duplicate report", at: iso(day, "11:30") });
    return h;
  }
  h.push({ label: "Approved", tone: "good", note: "Published on the public map", at: iso(day, "13:02") });
  if (r.status === "approved") return h;
  h.push({ label: "In progress", tone: "warn", note: "Assigned to the municipality", at: iso(day, "15:40") });
  if (r.status === "resolved") {
    h.push({ label: "Resolved", tone: "good", note: "Completion evidence approved", at: iso(day, "17:15") });
  }
  return h;
}

function seed(): AdminStore {
  const meta = new Map<string, AdminMeta>();
  for (const r of getRecordStore()) {
    const m: AdminMeta = { history: seedHistory(r) };
    if (r.status === "in_progress" || r.status === "resolved") {
      const muni = MUNICIPALITIES.find((x) => x.cities.includes(r.city)) ?? MUNICIPALITIES[8];
      m.assignment = { municipalityId: muni.id, at: iso(r.submittedAt.slice(0, 10), "15:40"), by: "Admin" };
    }
    if (r.status === "rejected") {
      m.rejection = {
        reason: "Duplicate report",
        message: "This issue was already reported. Please follow the original report for updates.",
        at: iso(r.submittedAt.slice(0, 10), "11:30"),
        by: "Admin",
      };
    }
    meta.set(r.id, m);
  }

  // Repair evidence sent by municipalities (waiting for admin verification).
  const ev = (id: string, e: Partial<RepairEvidence> & Pick<RepairEvidence, "comment" | "submittedBy">) => {
    const m = meta.get(id);
    if (!m) return;
    m.evidence = {
      status: "pending",
      submittedAt: "2026-11-26T08:31:00+02:00",
      afterPhotoUrl: "/images/admin/after-repair.svg",
      distanceFromPinM: 9,
      ...e,
    };
  };
  ev("r-1001", { submittedBy: "Beirut Municipality", comment: "Crew replaced the lamp and the cable this morning. The street is lit again from 17:30.", distanceFromPinM: 6 });
  ev("r-1103", { submittedBy: "Baabda Municipality", comment: "Both lamp posts at the roundabout were repaired and tested after dusk.", distanceFromPinM: 14 });
  ev("r-1302", { submittedBy: "Sidon Municipality", comment: "Containers were emptied and the corniche was cleaned. Collection frequency was increased.", distanceFromPinM: 22 });
  ev("r-1004", { submittedBy: "Beirut Municipality", comment: "Valve repaired by the Water Establishment crew. Street washed.", distanceFromPinM: 11 });
  ev("r-1203", {
    submittedBy: "Tripoli Municipality",
    comment: "Pavement slabs were levelled.",
    status: "rejected",
    submittedAt: "2026-11-20T10:12:00+02:00",
    distanceFromPinM: 48,
    decision: {
      reason: "Photo does not match the location",
      message: "The photo was taken about 50 m from the reported spot. Please send a photo of the damaged section.",
      at: "2026-11-21T09:30:00+02:00",
      by: "Admin",
    },
  });
  // Resolved reports keep their approved evidence.
  ev("r-1006", {
    submittedBy: "Beirut Municipality",
    comment: "All three lamps replaced.",
    status: "approved",
    submittedAt: "2026-10-04T09:00:00+02:00",
    decision: { at: "2026-10-05T10:00:00+02:00", by: "Admin" },
  });

  const flags: ReportFlag[] = [
    { id: "f-1", reportId: "r-1004", reason: "Possible duplicate", details: "Looks like the same leak as another report on Rashid Karami Street.", count: 3, flaggedAt: "2026-11-25T12:10:00+02:00", status: "open" },
    { id: "f-2", reportId: "r-1003", reason: "Photo shows a person", details: "A passer-by is clearly visible in the photo. Please check privacy.", count: 1, flaggedAt: "2026-11-25T18:40:00+02:00", status: "open" },
    { id: "f-3", reportId: "r-1002", reason: "Wrong location", details: "The pin is placed in the middle of the square, not on the road.", count: 2, flaggedAt: "2026-11-24T09:20:00+02:00", status: "open" },
    { id: "f-4", reportId: "r-1201", reason: "Already fixed", details: "Pothole was filled two days ago.", count: 1, flaggedAt: "2026-11-23T16:05:00+02:00", status: "dismissed", resolution: { note: "Checked, still open.", at: "2026-11-24T08:00:00+02:00", by: "Admin" } },
  ];
  return { meta, flags };
}

export function getAdminStore(): AdminStore {
  g.__baladeyeAdmin ??= seed();
  return g.__baladeyeAdmin;
}

/** Fake network delay so loading states are visible. Remove with the mock. */
export const mockLatency = () => new Promise((r) => setTimeout(r, 450));
