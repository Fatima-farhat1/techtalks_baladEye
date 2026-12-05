import mongoose, { Schema, type Model } from "mongoose";

/** A password reset link. Only a hash of the token is stored; it works once, for an hour. */
export interface PasswordResetDoc {
  /** sha256 of the token in the emailed link. */
  _id: string;
  userId: string;
  expiresAt: Date;
}

const schema = new Schema<PasswordResetDoc>({
  _id: { type: String, required: true },
  userId: { type: String, required: true, index: true },
  expiresAt: { type: Date, required: true },
});
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const PasswordResetModel =
  (mongoose.models.PasswordReset as Model<PasswordResetDoc> | undefined) ??
  mongoose.model<PasswordResetDoc>("PasswordReset", schema);
