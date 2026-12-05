export type Role = "guest" | "resident" | "admin" | "municipality";

export type ReportStatus =
  | "pending"
  | "under_review"
  | "approved"
  | "in_progress"
  | "waiting_confirmation" // repair evidence sent, an admin must confirm it is fixed
  | "resolved"
  | "rejected";

export type IssueCategory =
  | "potholes" | "damaged_roads" | "broken_streetlights" | "overflowing_garbage" | "water_leaks" | "other";

export interface User {
  id: string;
  fullName: string;
  /** Unique public handle chosen after the first Google sign-in. */
  username: string;
  /** Shown instead of `username` when Arabic is chosen (may be empty on older accounts). */
  usernameAr?: string;
  email: string;
  role: Exclude<Role, "guest">;
  district?: string;
}

export interface StatusHistoryEntry {
  status: ReportStatus;
  date: string; // ISO string
  comment?: string;
}

export type VerificationStatus = "pending" | "approved" | "rejected";

/** After-repair evidence. Verified by a BaladEye moderator, NOT an official municipal verification. */
export interface RepairEvidence {
  status: VerificationStatus;
  photoUrl?: string;
  comment?: string;
  submittedAt: string;
  feedback?: string; // rejection feedback
}

export interface LocationValue {
  lat: number;
  lng: number;
  address: string;
}

export interface Report {
  id: string;
  code: string; // e.g. "BE-1482"
  category: IssueCategory;
  title: string;
  description: string;
  address: string;
  latitude: number;
  longitude: number;
  photoUrl?: string;
  status: ReportStatus;
  submittedAt: string;
  history: StatusHistoryEntry[];
  statusNote?: string;
  rejectionReason?: string;
  /** The same, in parts: the reason (a fixed list, translated) and the moderator's own words. */
  rejection?: { reason: string; message?: string };
  assignedToMunicipality?: boolean;
  repairEvidence?: RepairEvidence;
}
