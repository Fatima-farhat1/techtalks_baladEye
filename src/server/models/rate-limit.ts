import mongoose, { Schema, type Model } from "mongoose";

/** One counter per key and time window (services/rate-limit). Expires on its own. */
export interface RateLimitDoc {
  /** "<name>:<who>:<window start>" */
  _id: string;
  used: number;
  expiresAt: Date;
}

const schema = new Schema<RateLimitDoc>({
  _id: { type: String, required: true },
  used: { type: Number, required: true, default: 0 },
  expiresAt: { type: Date, required: true },
});
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const RateLimitModel =
  (mongoose.models.RateLimit as Model<RateLimitDoc> | undefined) ??
  mongoose.model<RateLimitDoc>("RateLimit", schema);
