import mongoose, { Schema, type Model, type Types } from "mongoose";

/** Ratings of a repair: one document per report and account, which that account may change. */
export interface RatingDoc {
  _id: Types.ObjectId;
  reportCode: string;
  userId: string;
  stars: number;
  comment?: string;
  createdAt: Date;
  updatedAt: Date;
}

const ratingSchema = new Schema<RatingDoc>(
  {
    reportCode: { type: String, required: true },
    userId: { type: String, required: true },
    stars: { type: Number, min: 1, max: 5, required: true },
    comment: String,
  },
  { timestamps: true },
);

ratingSchema.index({ reportCode: 1, userId: 1 }, { unique: true });
ratingSchema.index({ reportCode: 1, updatedAt: -1 });

export const RatingModel =
  (mongoose.models.Rating as Model<RatingDoc> | undefined) ?? mongoose.model<RatingDoc>("Rating", ratingSchema);
