import mongoose, { Schema, type Model, type Types } from "mongoose";
import type { FlagStatus } from "@/features/admin/types";

/** A resident flag on a public report. No creation API yet: seeded only. */
export interface FlagDoc {
  _id: Types.ObjectId;
  reportCode: string;
  reason: string;
  details: string;
  count: number;
  flaggedAt: Date;
  status: FlagStatus;
  resolution?: { note: string; at: Date; by: { id: string; name: string } };
}

const flagSchema = new Schema<FlagDoc>({
  reportCode: { type: String, required: true },
  reason: { type: String, required: true },
  details: { type: String, default: "" },
  count: { type: Number, default: 1 },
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

export const FlagModel =
  (mongoose.models.Flag as Model<FlagDoc> | undefined) ?? mongoose.model<FlagDoc>("Flag", flagSchema);
