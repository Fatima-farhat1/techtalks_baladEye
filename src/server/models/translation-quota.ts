import mongoose, { Schema, type Model } from "mongoose";

/** Characters one visitor (by IP) sent to the translator today. Expires on its own. */
export interface TranslationQuotaDoc {
  /** "<ip>:<YYYY-MM-DD>" */
  _id: string;
  chars: number;
  expiresAt: Date;
}

const schema = new Schema<TranslationQuotaDoc>({
  _id: { type: String, required: true },
  chars: { type: Number, required: true, default: 0 },
  expiresAt: { type: Date, required: true },
});
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const TranslationQuotaModel =
  (mongoose.models.TranslationQuota as Model<TranslationQuotaDoc> | undefined) ??
  mongoose.model<TranslationQuotaDoc>("TranslationQuota", schema);
