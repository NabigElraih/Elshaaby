import nodemailer from "nodemailer";
import { buildConfirmation, buildRefund } from "./emailTemplates.js";

const { SMTP_HOST, SMTP_PORT = "587", SMTP_USER, SMTP_PASS, MAIL_FROM = "Elshaaby <orders@example.com>", SUPPORT_EMAIL, CURRENCY = "usd" } = process.env;
const cfg = { currency: CURRENCY, supportEmail: SUPPORT_EMAIL, storeName: "Elshaaby" };

// No SMTP_HOST? Emails are only printed to the console, which is handy while developing.
export const emailEnabled = Boolean(SMTP_HOST);
const transport = emailEnabled
  ? nodemailer.createTransport({ host: SMTP_HOST, port: Number(SMTP_PORT), secure: Number(SMTP_PORT) === 465, auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASS } : undefined })
  : nodemailer.createTransport({ jsonTransport: true });

async function send(to, { subject, html, text }) {
  if (!to) throw new Error("Order has no email address");
  await transport.sendMail({ from: MAIL_FROM, to, subject, html, text, ...(SUPPORT_EMAIL ? { replyTo: SUPPORT_EMAIL } : {}) });
  if (!emailEnabled) console.log(`[email disabled: set SMTP_HOST] would send to ${to}: "${subject}"`);
}
export const sendConfirmation = (order) => send(order.email, buildConfirmation(order, order.lang, cfg));
export const sendRefund = (order, amount) => send(order.email, buildRefund(order, amount, order.lang, cfg));
