import mongoose, { Schema, type Model } from "mongoose";

export interface CounterDoc {
  _id: string;
  seq: number;
}

const counterSchema = new Schema<CounterDoc>({
  _id: { type: String, required: true },
  seq: { type: Number, required: true, default: 0 },
});

export const CounterModel =
  (mongoose.models.Counter as Model<CounterDoc> | undefined) ??
  mongoose.model<CounterDoc>("Counter", counterSchema);
