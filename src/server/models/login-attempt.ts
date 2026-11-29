import mongoose, { Schema, type Model } from "mongoose";

export interface LoginAttemptDoc {
  /** Lowercased email. */
  _id: string;
  count: number;
  expiresAt: Date;
}

const schema = new Schema<LoginAttemptDoc>({
  _id: { type: String, required: true },
  count: { type: Number, required: true, default: 0 },
  expiresAt: { type: Date, required: true },
});
// MongoDB removes expired documents (the login code also checks the date itself).
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const LoginAttemptModel =
  (mongoose.models.LoginAttempt as Model<LoginAttemptDoc> | undefined) ??
  mongoose.model<LoginAttemptDoc>("LoginAttempt", schema);
