import nodemailer from "nodemailer";
import { logger } from "./logger";

const SMTP_HOST = process.env.SMTP_HOST ?? "smtp.gmail.com";
const SMTP_PORT = Number(process.env.SMTP_PORT ?? "587");
const SMTP_USER = process.env.SMTP_USER ?? "";
const SMTP_PASS = process.env.SMTP_PASS ?? "";
const SMTP_FROM = process.env.SMTP_FROM ?? SMTP_USER;
const ADMIN_EMAIL = process.env.ADMIN_EMAIL ?? "donfre@protonmail.com";

const transporter = nodemailer.createTransport({
  host: SMTP_HOST,
  port: SMTP_PORT,
  secure: SMTP_PORT === 465,
  auth: { user: SMTP_USER, pass: SMTP_PASS },
});

export async function sendReviewEmail(opts: {
  membershipNumber: string;
  contact: string;
  reviewToken: string;
  lang: string;
  baseUrl: string;
}) {
  const { membershipNumber, contact, reviewToken, lang, baseUrl } = opts;
  const acceptUrl = `${baseUrl}/api/review?token=${reviewToken}&action=accept`;
  const denyUrl = `${baseUrl}/api/review?token=${reviewToken}&action=deny`;

  const subject =
    lang === "DK"
      ? `Ny valideringsanmodning — ${membershipNumber}`
      : `New validation request — ${membershipNumber}`;

  const html = `
    <div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:24px;">
      <h2 style="color:#1a1a2e;">ElderSafe — Validation Request</h2>
      <p>A new membership validation request has been submitted:</p>
      <table style="border-collapse:collapse;width:100%;margin:16px 0;">
        <tr>
          <td style="padding:8px 12px;background:#f0f2f5;font-weight:600;border-radius:4px 0 0 4px;width:40%;">Membership No.</td>
          <td style="padding:8px 12px;background:#f0f2f5;">${membershipNumber}</td>
        </tr>
        <tr>
          <td style="padding:8px 12px;font-weight:600;">Contact</td>
          <td style="padding:8px 12px;">${contact}</td>
        </tr>
        <tr>
          <td style="padding:8px 12px;background:#f0f2f5;font-weight:600;">Language</td>
          <td style="padding:8px 12px;background:#f0f2f5;">${lang}</td>
        </tr>
      </table>
      <p style="margin-top:24px;">Please review and take action:</p>
      <div style="display:flex;gap:12px;margin-top:16px;">
        <a href="${acceptUrl}" style="display:inline-block;padding:14px 28px;background:#1a7a4a;color:#fff;text-decoration:none;border-radius:6px;font-weight:700;font-size:16px;">✓ ACCEPT</a>
        &nbsp;&nbsp;
        <a href="${denyUrl}" style="display:inline-block;padding:14px 28px;background:#c0392b;color:#fff;text-decoration:none;border-radius:6px;font-weight:700;font-size:16px;">✗ DENY</a>
      </div>
      <p style="margin-top:32px;font-size:12px;color:#888;">This link is unique and single-use. Submitted at ${new Date().toISOString()}</p>
    </div>
  `;

  if (!SMTP_USER || !SMTP_PASS) {
    logger.warn("Email not sent — SMTP_USER / SMTP_PASS not configured");
    logger.info({ acceptUrl, denyUrl }, "Review links (email not configured)");
    return;
  }

  await transporter.sendMail({
    from: `"ElderSafe" <${SMTP_FROM}>`,
    to: ADMIN_EMAIL,
    subject,
    html,
  });
}

export async function sendApprovalConfirmation(opts: {
  contact: string;
  lang: string;
}) {
  if (!SMTP_USER || !SMTP_PASS) return;
  const { contact, lang } = opts;
  const isEmail = contact.includes("@");
  if (!isEmail) return;

  const subject =
    lang === "DK" ? "Dit ElderSafe-medlemskab er godkendt" : "Your ElderSafe membership is approved";
  const body =
    lang === "DK"
      ? `<p>Tillykke! Din anmodning er godkendt. Du kan nu logge ind på ElderSafe.</p>`
      : `<p>Congratulations! Your request has been approved. You can now log in to ElderSafe.</p>`;

  await transporter.sendMail({
    from: `"ElderSafe" <${SMTP_FROM}>`,
    to: contact,
    subject,
    html: `<div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:24px;">
      <h2 style="color:#1a1a2e;">ElderSafe</h2>${body}</div>`,
  });
}
