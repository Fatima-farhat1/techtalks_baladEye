/** Password reset by email link (Gmail SMTP, services/email). Must not import next/*. */
import { createHash, randomBytes } from "node:crypto";
import { hashPassword } from "../auth/password";
import { HttpError } from "../http";
import { LoginAttemptModel } from "../models/login-attempt";
import { PasswordResetModel } from "../models/password-reset";
import { UserModel, type UserDoc } from "../models/user";
import { sendEmail } from "./email";

const LINK_LIFETIME_MS = 60 * 60 * 1000;
const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

/**
 * Emails a reset link if the account exists. Says nothing either way, so the reply can't be
 * used to find out who has an account. `appUrl` is the site's address for the link.
 */
export async function requestPasswordReset(email: string, appUrl: string) {
  const user = await UserModel.findOne({ email }).lean<UserDoc>();
  if (!user) return;
  const token = randomBytes(32).toString("base64url");
  await PasswordResetModel.create({
    _id: hashToken(token),
    userId: user._id.toString(),
    expiresAt: new Date(Date.now() + LINK_LIFETIME_MS),
  });
  const link = `${appUrl.replace(/\/$/, "")}/reset-password?token=${token}`;
  await sendEmail({
    to: user.email,
    subject: "Reset your BaladEye password",
    text: [
      `Hello ${user.fullName},`,
      "",
      "Someone asked to reset the password of your BaladEye account. To choose a new password, open this link within one hour:",
      "",
      link,
      "",
      "If it wasn't you, ignore this email: your password stays the same.",
    ].join("\n"),
  });
}

/** Sets the new password. The link works once; every existing session is signed out. */
export async function resetPassword(token: string, password: string) {
  // Deleting is what makes the link single use, even with two clicks at once.
  const reset = await PasswordResetModel.findOneAndDelete({ _id: hashToken(token), expiresAt: { $gt: new Date() } });
  if (!reset) throw new HttpError(400, "This reset link is invalid or has expired. Ask for a new one.");
  const user = await UserModel.findByIdAndUpdate(
    reset.userId,
    { passwordHash: await hashPassword(password), passwordChangedAt: new Date() },
    { returnDocument: "after" },
  ).lean<UserDoc>();
  if (!user) throw new HttpError(400, "This reset link is invalid or has expired. Ask for a new one.");
  // Other links for this account stop working, and the owner is no longer locked out.
  await PasswordResetModel.deleteMany({ userId: reset.userId });
  const email = user.email.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  await LoginAttemptModel.deleteMany({ _id: { $regex: `^(${email}\\||email-lock:${email}$)` } });
}
