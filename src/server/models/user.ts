import mongoose, { Schema, type Model, type Types } from "mongoose";

export const USER_ROLES = ["resident", "admin", "municipality"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export interface UserDoc {
  _id: Types.ObjectId;
  email: string;
  fullName: string;
  passwordHash: string;
  role: UserRole;
  district?: string;
  /** Set for municipality accounts (id from server/domain/municipalities). */
  municipalityId?: string;
  /** Set by a password reset: sessions issued before it are no longer valid. */
  passwordChangedAt?: Date;
}

const userSchema = new Schema<UserDoc>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    fullName: { type: String, required: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: USER_ROLES, required: true, default: "resident" },
    district: String,
    municipalityId: String,
    passwordChangedAt: Date,
  },
  { timestamps: true },
);

export const UserModel =
  (mongoose.models.User as Model<UserDoc> | undefined) ?? mongoose.model<UserDoc>("User", userSchema);
