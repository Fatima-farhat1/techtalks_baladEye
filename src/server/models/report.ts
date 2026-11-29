import mongoose, { Schema, type Model, type Types } from "mongoose";
import {
  REPORT_CATEGORIES,
  REPORT_STATUSES,
  type ReportCategory,
  type ReportStatus,
} from "@/features/reports/types";
import { HISTORY_EVENTS, type HistoryItem } from "../domain/history";

/** Who did something. `id` is the user's id as a string. */
export interface Actor {
  id: string;
  name: string;
}

export interface ReportEvidence {
  status: "pending" | "approved" | "rejected";
  photoFileId: string;
  comment: string;
  submittedAt: Date;
  submittedBy: Actor;
  distanceFromPinM?: number;
  decision?: { reason?: string; message?: string; at: Date; by: Actor };
}

export interface ReportRating {
  stars: number;
  comment?: string;
  by: string;
  at: Date;
}

/** One document per report, so every status change is a single atomic update. */
export interface ReportDoc {
  _id: Types.ObjectId;
  /** Public id, e.g. "BE-1001". */
  code: string;
  reporter: Actor & { phone?: string };
  category: ReportCategory;
  title: string;
  description: string;
  address: string;
  city: string;
  latitude: number;
  longitude: number;
  photoFileId?: string;
  status: ReportStatus;
  rejection?: { reason: string; message: string; at: Date; by: Actor };
  assignment?: { municipalityId: string; at: Date; by: Actor };
  evidence?: ReportEvidence;
  rating?: ReportRating;
  history: HistoryItem[];
  submittedAt: Date;
}

const sub = (definition: Record<string, unknown>) => new Schema(definition, { _id: false });

const actor = { id: { type: String, required: true }, name: { type: String, required: true } };
const actorSchema = sub(actor);

const decisionSchema = sub({
  reason: String,
  message: String,
  at: { type: Date, required: true },
  by: { type: actorSchema, required: true },
});

const evidenceSchema = sub({
  status: { type: String, enum: ["pending", "approved", "rejected"], required: true },
  photoFileId: { type: String, required: true },
  comment: { type: String, default: "" },
  submittedAt: { type: Date, required: true },
  submittedBy: { type: actorSchema, required: true },
  distanceFromPinM: Number,
  decision: { type: decisionSchema, default: undefined },
});

const historySchema = sub({
  event: { type: String, enum: HISTORY_EVENTS, required: true },
  status: { type: String, enum: REPORT_STATUSES, required: true },
  note: String,
  at: { type: Date, required: true },
  by: { type: sub({ ...actor, role: String }), default: undefined },
});

const reportSchema = new Schema<ReportDoc>(
  {
    code: { type: String, required: true, unique: true },
    reporter: { type: sub({ ...actor, phone: String }), required: true },
    category: { type: String, enum: REPORT_CATEGORIES, required: true },
    title: { type: String, required: true },
    description: { type: String, required: true },
    address: { type: String, required: true },
    city: { type: String, required: true },
    latitude: { type: Number, required: true },
    longitude: { type: Number, required: true },
    photoFileId: String,
    status: { type: String, enum: REPORT_STATUSES, required: true, default: "pending" },
    rejection: {
      type: sub({ reason: String, message: String, at: Date, by: actorSchema }),
      default: undefined,
    },
    assignment: {
      type: sub({ municipalityId: String, at: Date, by: actorSchema }),
      default: undefined,
    },
    evidence: { type: evidenceSchema, default: undefined },
    rating: {
      type: sub({
        stars: { type: Number, min: 1, max: 5, required: true },
        comment: String,
        by: { type: String, required: true },
        at: { type: Date, required: true },
      }),
      default: undefined,
    },
    history: { type: [historySchema], default: [] },
    submittedAt: { type: Date, required: true, default: Date.now },
  },
  { timestamps: true },
);

reportSchema.index({ status: 1, submittedAt: -1 });
reportSchema.index({ category: 1, status: 1, submittedAt: -1 });
reportSchema.index({ "reporter.id": 1, submittedAt: -1 });
reportSchema.index({ "evidence.status": 1, "evidence.submittedAt": -1 });
reportSchema.index({ "assignment.municipalityId": 1, status: 1 }); // for TB-77

export const ReportModel =
  (mongoose.models.Report as Model<ReportDoc> | undefined) ??
  mongoose.model<ReportDoc>("Report", reportSchema);
