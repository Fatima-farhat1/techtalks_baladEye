import {
  Construction,
  Droplet,
  Lightbulb,
  Route,
  Trash2,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import type { IssueCategory, ReportStatus } from "@/types";

export const STATUS_META: Record<
  ReportStatus,
  { label: string; dot: string; text: string; bg: string }
> = {
  pending: { label: "Pending", dot: "bg-status-pending", text: "text-status-pending-text", bg: "bg-status-pending/10" },
  under_review: { label: "Under Review", dot: "bg-status-review", text: "text-status-review-text", bg: "bg-status-review/10" },
  approved: { label: "Approved", dot: "bg-status-approved", text: "text-status-approved-text", bg: "bg-status-approved/10" },
  in_progress: { label: "In Progress", dot: "bg-status-progress", text: "text-status-progress-text", bg: "bg-status-progress/15" },
  resolved: { label: "Resolved", dot: "bg-status-resolved", text: "text-status-resolved-text", bg: "bg-status-resolved/10" },
  rejected: { label: "Rejected", dot: "bg-status-rejected", text: "text-status-rejected-text", bg: "bg-status-rejected/10" },
};

export const CATEGORY_META: Record<
  IssueCategory,
  { label: string; description: string; icon: LucideIcon; tint: string; color: string }
> = {
  potholes: { label: "Potholes", description: "Holes and sunken patches in the asphalt", icon: Construction, tint: "bg-cone/10", color: "text-cone" },
  damaged_roads: { label: "Damaged Roads", description: "Cracks, collapsed edges, missing covers", icon: Route, tint: "bg-line/60", color: "text-muted" },
  broken_streetlights: { label: "Broken Streetlights", description: "Dark, flickering or damaged lamp posts", icon: Lightbulb, tint: "bg-status-progress/15", color: "text-status-progress" },
  overflowing_garbage: { label: "Overflowing Garbage", description: "Bins not collected, waste on sidewalks", icon: Trash2, tint: "bg-status-resolved/10", color: "text-status-resolved" },
  water_leaks: { label: "Water Leaks", description: "Burst pipes, open valves, flooding", icon: Droplet, tint: "bg-link/10", color: "text-link" },
  other: { label: "Other Infrastructure Issues", description: "Signs, sidewalks, drains, barriers", icon: Wrench, tint: "bg-line/60", color: "text-muted" },
};

export const CATEGORY_OPTIONS = (Object.keys(CATEGORY_META) as IssueCategory[]).map((id) => ({
  id,
  ...CATEGORY_META[id],
}));

export const MAX_PHOTO_SIZE_MB = 10;
export const ACCEPTED_PHOTO_TYPES = ["image/jpeg", "image/png"];
