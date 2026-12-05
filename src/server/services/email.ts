/**
 * Sends email through Gmail SMTP (nodemailer). Settings: GMAIL_USER, GMAIL_APP_PASSWORD
 * (a Google "app password", not the account password) and optionally MAIL_FROM.
 * SMTP_HOST/SMTP_PORT replace Gmail (the tests use a local fake server).
 * Without settings nothing is sent: the message is logged instead. Must not import next/*.
 */
import nodemailer, { type Transporter } from "nodemailer";

let transporter: Transporter | null | undefined;

function getTransporter(): Transporter | null {
  if (transporter !== undefined) return transporter;
  const { SMTP_HOST, SMTP_PORT, GMAIL_USER, GMAIL_APP_PASSWORD } = process.env;
  if (SMTP_HOST) {
    transporter = nodemailer.createTransport({ host: SMTP_HOST, port: Number(SMTP_PORT) || 25, secure: false, ignoreTLS: true });
  } else if (GMAIL_USER && GMAIL_APP_PASSWORD) {
    transporter = nodemailer.createTransport({ service: "gmail", auth: { user: GMAIL_USER, pass: GMAIL_APP_PASSWORD } });
  } else {
    transporter = null;
  }
  return transporter;
}

export const emailEnabled = () => getTransporter() !== null;

export interface Email {
  to: string;
  subject: string;
  text: string;
}

/** Returns false when email is not set up or sending failed (logged, never thrown). */
export async function sendEmail(email: Email): Promise<boolean> {
  const transport = getTransporter();
  if (!transport) {
    console.warn(`Email is not set up (GMAIL_USER, GMAIL_APP_PASSWORD): not sent to ${email.to}: ${email.subject}`);
    return false;
  }
  try {
    await transport.sendMail({
      from: process.env.MAIL_FROM || `BaladEye <${process.env.GMAIL_USER ?? "no-reply@baladeye.local"}>`,
      ...email,
    });
    return true;
  } catch (error) {
    console.error("Could not send email", error);
    return false;
  }
}
