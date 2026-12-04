/** Contact-form messages and misuse reports (admin "Messages" page). Must not import next/*. */
import { isValidObjectId } from "mongoose";
import type { ContactValues, MisuseValues } from "@/lib/validation/support";
import { HttpError } from "../http";
import { MessageModel, type MessageDoc } from "../models/message";
import type { Actor } from "../models/report";
import { flagReasonForMisuse, flagReport, normalizeReportCode } from "./flags";
import { notifyAdmins } from "./notifications";

/** Admins hear about every new message; the subject is the item's second line. */
const notifyNewMessage = (message: MessageDoc) =>
  notifyAdmins({ type: "new_message", text: "New message", link: "/admin/messages", reportTitle: message.subject, at: message.createdAt });

export async function saveContactMessage(input: ContactValues, userId?: string) {
  const message = await MessageModel.create({
    kind: "contact",
    name: input.name,
    email: input.email,
    subject: input.topic,
    body: input.message,
    userId,
  });
  await notifyNewMessage(message.toObject());
}

/** Also flags the report when the message names a public one. */
export async function saveMisuseReport(input: MisuseValues, userId?: string) {
  const reportCode = normalizeReportCode(input.reportCode) ?? undefined;
  const message = await MessageModel.create({
    kind: "misuse",
    email: input.email || undefined,
    subject: input.type,
    reportCode: reportCode ?? (input.reportCode?.trim() || undefined),
    body: input.description,
    userId,
  });
  await notifyNewMessage(message.toObject());
  if (reportCode) {
    await flagReport(reportCode, flagReasonForMisuse(input.type), input.description.slice(0, 500)).catch((error) => {
      // The message is saved either way; a flag that can't be added is not the sender's problem.
      if (!(error instanceof HttpError)) throw error;
    });
  }
}

export interface AdminMessage {
  id: string;
  kind: MessageDoc["kind"];
  name?: string;
  email?: string;
  subject: string;
  reportCode?: string;
  body: string;
  status: MessageDoc["status"];
  createdAt: string;
  handled?: { at: string; by: string };
}

const toAdmin = (m: MessageDoc): AdminMessage => ({
  id: m._id.toString(),
  kind: m.kind,
  name: m.name,
  email: m.email,
  subject: m.subject,
  reportCode: m.reportCode,
  body: m.body,
  status: m.status,
  createdAt: m.createdAt.toISOString(),
  handled: m.handled && { at: m.handled.at.toISOString(), by: m.handled.by.name },
});

/** Callers must check the admin role first. */
export async function listMessages(status?: MessageDoc["status"]) {
  const docs = await MessageModel.find(status ? { status } : {}).sort({ createdAt: -1 }).limit(200).lean<MessageDoc[]>();
  return docs.map(toAdmin);
}

export const countOpenMessages = () => MessageModel.countDocuments({ status: "open" });

/** Callers must check the admin role first. Only open messages can be marked handled. */
export async function markMessageHandled(id: string, admin: Actor) {
  if (!isValidObjectId(id)) throw new HttpError(404, "This message no longer exists.");
  const updated = await MessageModel.findOneAndUpdate(
    { _id: id, status: "open" },
    { status: "handled", handled: { at: new Date(), by: { id: admin.id, name: admin.name } } },
    { returnDocument: "after" },
  ).lean<MessageDoc>();
  if (updated) return { message: "Marked as handled." };
  if (!(await MessageModel.exists({ _id: id }))) throw new HttpError(404, "This message no longer exists.");
  throw new HttpError(409, "This message was already handled. Refresh the page.");
}
