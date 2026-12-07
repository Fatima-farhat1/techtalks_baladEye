import mongoose, { Schema, type Model, type Types } from "mongoose";

export const USER_ROLES = ["resident", "admin", "municipality"] as const;
export type UserRole = (typeof USER_ROLES)[number];

/**
 * An account. People sign in with Google, or with their username (or email) and password once
 * they have set one (src/auth.ts). Every account must set a username and password once.
 * Staff are added by an admin as an email + role before they first sign in (an "invite":
 * no googleId yet); their Google account is linked on first sign-in by verified email.
 */
export interface UserDoc {
  _id: Types.ObjectId;
  /** Lowercase; the Google account's verified email. */
  email: string;
  /** The name on the Google account (shown to admins, never publicly). Empty for an invite. */
  fullName: string;
  /** Google's stable account id (`sub`). Unset until the first Google sign-in. */
  googleId?: string;
  /** Unique public handle, lowercase: 3-20 letters, digits or _. Unset until chosen. */
  username?: string;
  /** The username shown when Arabic is chosen. */
  usernameAr?: string;
  role: UserRole;
  district?: string;
  /** Set for municipality accounts (id from server/domain/municipalities). */
  municipalityId?: string;
  /** scrypt hash (server/auth/password.ts). Never selected unless asked for (`+passwordHash`). */
  passwordHash?: string;
  passwordSetAt?: Date;
  /** When a resident accepted the guidelines and privacy policy. */
  acceptedTermsAt?: Date;
  createdAt?: Date;
}

const userSchema = new Schema<UserDoc>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    fullName: { type: String, trim: true, default: "" },
    googleId: { type: String, unique: true, sparse: true },
    username: { type: String, unique: true, sparse: true, lowercase: true, trim: true },
    usernameAr: { type: String, unique: true, sparse: true, trim: true },
    role: { type: String, enum: USER_ROLES, required: true, default: "resident" },
    district: String,
    municipalityId: String,
    acceptedTermsAt: Date,
    passwordHash: { type: String, select: false },
    passwordSetAt: Date,
  },
  { timestamps: true },
);

export const UserModel =
  (mongoose.models.User as Model<UserDoc> | undefined) ?? mongoose.model<UserDoc>("User", userSchema);
