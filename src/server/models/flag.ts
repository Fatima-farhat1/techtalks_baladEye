import mongoose, { Schema, type Model, type Types } from "mongoose";
import type { FlagStatus } from "@/features/admin/types";

/** Flags on a public report, one document per report and reason while open (services/flags). */
export interface FlagDoc {
  _id: Types.ObjectId;
  reportCode: string;
  reason: string;
  details: string;
  count: number;
  /** Signed-in users who flagged this report with this reason: each may flag a report once. */
  flaggedBy: string[];
  flaggedAt: Date;
  status: FlagStatus;
  resolution?: { note: string; at: Date; by: { id: string; name: string } };
}

const flagSchema = new Schema<FlagDoc>({
  reportCode: { type: String, required: true },
  reason: { type: String, required: true },
  details: { type: String, default: "" },
  count: { type: Number, default: 1 },
  flaggedBy: { type: [String], default: [] },
  flaggedAt: { type: Date, required: true, default: Date.now },
  status: { type: String, enum: ["open", "dismissed", "actioned"], required: true, default: "open" },
  resolution: {
    type: new Schema(
      { note: String, at: Date, by: new Schema({ id: String, name: String }, { _id: false }) },
      { _id: false },
    ),
    default: undefined,
  },
});

flagSchema.index({ status: 1, flaggedAt: -1 });
flagSchema.index({ reportCode: 1, flaggedBy: 1 });

export const FlagModel =
  (mongoose.models.Flag as Model<FlagDoc> | undefined) ?? mongoose.model<FlagDoc>("Flag", flagSchema);
