import mongoose, { Schema, type Model, type Types } from "mongoose";

/** A contact-form message or a misuse report, read on the admin "Messages" page. */
export interface MessageDoc {
  _id: Types.ObjectId;
  kind: "contact" | "misuse";
  /** Contact: the sender's name. */
  name?: string;
  /** Required for contact, optional for misuse. */
  email?: string;
  /** Contact topic or misuse type. */
  subject: string;
  /** Misuse: the report it is about, when given (e.g. "BE-1001"). */
  reportCode?: string;
  body: string;
  /** Signed-in sender, if any. */
  userId?: string;
  status: "open" | "handled";
  createdAt: Date;
  handled?: { at: Date; by: { id: string; name: string } };
}

const schema = new Schema<MessageDoc>({
  kind: { type: String, enum: ["contact", "misuse"], required: true },
  name: String,
  email: String,
  subject: { type: String, required: true },
  reportCode: String,
  body: { type: String, required: true },
  userId: String,
  status: { type: String, enum: ["open", "handled"], required: true, default: "open" },
  createdAt: { type: Date, required: true, default: () => new Date() },
  handled: {
    type: new Schema(
      { at: Date, by: new Schema({ id: String, name: String }, { _id: false }) },
      { _id: false },
    ),
    default: undefined,
  },
});
schema.index({ status: 1, createdAt: -1 });

export const MessageModel =
  (mongoose.models.Message as Model<MessageDoc> | undefined) ?? mongoose.model<MessageDoc>("Message", schema);
