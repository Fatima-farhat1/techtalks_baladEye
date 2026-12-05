import mongoose, { Schema, type Model } from "mongoose";

/** A machine translation, stored once and reused (services/translate). */
export interface TranslationDoc {
  /** sha256 of "<lang>\n<source text>": an edited text gets a new translation. */
  _id: string;
  lang: "ar";
  source: string;
  text: string;
  createdAt: Date;
}

const schema = new Schema<TranslationDoc>({
  _id: { type: String, required: true },
  lang: { type: String, enum: ["ar"], required: true },
  source: { type: String, required: true },
  text: { type: String, required: true },
  createdAt: { type: Date, required: true, default: () => new Date() },
});

export const TranslationModel =
  (mongoose.models.Translation as Model<TranslationDoc> | undefined) ??
  mongoose.model<TranslationDoc>("Translation", schema);
