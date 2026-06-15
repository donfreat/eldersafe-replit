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
      <div style="margin-top:16px;">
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
  loginToken: string;
  baseUrl: string;
}) {
  if (!SMTP_USER || !SMTP_PASS) return;
  const { contact, lang, loginToken, baseUrl } = opts;
  const isEmail = contact.includes("@");
  if (!isEmail) return;

  const loginUrl = `${baseUrl}/?lt=${loginToken}`;

  const subject =
    lang === "DK"
      ? "Dit ElderSafe-medlemskab er godkendt ✓"
      : "Your ElderSafe membership is approved ✓";

  const html =
    lang === "DK"
      ? `
    <div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:24px;">
      <div style="background:#1a1a2e;padding:20px 24px;border-radius:10px 10px 0 0;text-align:center;">
        <span style="font-size:20px;font-weight:800;color:#fff;letter-spacing:0.1em;">ELDERSAFE</span>
      </div>
      <div style="background:#f7f8fa;padding:32px 24px;border-radius:0 0 10px 10px;border:1px solid #e8eaed;border-top:none;">
        <div style="width:60px;height:60px;background:#1a7a4a;border-radius:50%;display:flex;align-items:center;justify-content:center;margin:0 auto 20px;font-size:26px;color:#fff;text-align:center;line-height:60px;">✓</div>
        <h2 style="color:#1a1a2e;text-align:center;margin:0 0 12px;">Tillykke! Du er godkendt</h2>
        <p style="color:#555;font-size:15px;line-height:1.65;text-align:center;margin:0 0 28px;">
          Dit Ældresagen-medlemskab er nu verificeret. Klik på knappen nedenfor for at logge ind og få adgang til dine digitale tjenester.
        </p>
        <div style="text-align:center;margin-bottom:28px;">
          <a href="${loginUrl}" style="display:inline-block;padding:16px 36px;background:#1a1a2e;color:#fff;text-decoration:none;border-radius:8px;font-weight:700;font-size:16px;">
            Log ind på ElderSafe →
          </a>
        </div>
        <p style="font-size:12px;color:#aaa;text-align:center;margin:0;">
          Linket er personligt og kun til dig. Det udløber ikke, men kan kun bruges én gang til at bekræfte din identitet.
        </p>
      </div>
    </div>`
      : `
    <div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:24px;">
      <div style="background:#1a1a2e;padding:20px 24px;border-radius:10px 10px 0 0;text-align:center;">
        <span style="font-size:20px;font-weight:800;color:#fff;letter-spacing:0.1em;">ELDERSAFE</span>
      </div>
      <div style="background:#f7f8fa;padding:32px 24px;border-radius:0 0 10px 10px;border:1px solid #e8eaed;border-top:none;">
        <div style="width:60px;height:60px;background:#1a7a4a;border-radius:50%;display:flex;align-items:center;justify-content:center;margin:0 auto 20px;font-size:26px;color:#fff;text-align:center;line-height:60px;">✓</div>
        <h2 style="color:#1a1a2e;text-align:center;margin:0 0 12px;">Congratulations! You're approved</h2>
        <p style="color:#555;font-size:15px;line-height:1.65;text-align:center;margin:0 0 28px;">
          Your Ældresagen membership has been verified. Click the button below to log in and access your digital services.
        </p>
        <div style="text-align:center;margin-bottom:28px;">
          <a href="${loginUrl}" style="display:inline-block;padding:16px 36px;background:#1a1a2e;color:#fff;text-decoration:none;border-radius:8px;font-weight:700;font-size:16px;">
            Log in to ElderSafe →
          </a>
        </div>
        <p style="font-size:12px;color:#aaa;text-align:center;margin:0;">
          This link is personal and only for you. It does not expire but can only be used once to confirm your identity.
        </p>
      </div>
    </div>`;

  await transporter.sendMail({
    from: `"ElderSafe" <${SMTP_FROM}>`,
    to: contact,
    subject,
    html,
  });
}

export async function sendEmailCredentialsToMember(opts: {
  elderSafeEmail: string;
  password: string;
  lang: string;
  loginToken: string;
  baseUrl: string;
}) {
  if (!SMTP_USER || !SMTP_PASS) return;
  const { elderSafeEmail, password, lang, loginToken, baseUrl } = opts;
  const loginUrl = `${baseUrl}/?lt=${loginToken}`;

  const subject =
    lang === "DK"
      ? "Din ElderSafe e-mail er klar til brug"
      : "Your ElderSafe email is ready";

  const html =
    lang === "DK"
      ? `
    <div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:24px;">
      <div style="background:#1a1a2e;padding:20px 24px;border-radius:10px 10px 0 0;text-align:center;">
        <span style="font-size:20px;font-weight:800;color:#fff;letter-spacing:0.1em;">ELDERSAFE</span>
      </div>
      <div style="background:#f7f8fa;padding:32px 24px;border-radius:0 0 10px 10px;border:1px solid #e8eaed;border-top:none;">
        <div style="width:60px;height:60px;background:#1a7a4a;border-radius:50%;display:flex;align-items:center;justify-content:center;margin:0 auto 20px;font-size:26px;color:#fff;text-align:center;line-height:60px;">&#128231;</div>
        <h2 style="color:#1a1a2e;text-align:center;margin:0 0 12px;">Din ElderSafe e-mail er oprettet</h2>
        <p style="color:#555;font-size:15px;line-height:1.65;text-align:center;margin:0 0 28px;">
          Din personlige e-mailadresse hos ElderSafe er nu aktiv. Du kan logge ind med nedenstående oplysninger.
        </p>
        <table style="border-collapse:collapse;width:100%;margin:0 0 24px;font-size:14px;">
          <tr><td style="padding:8px 12px;background:#f0f2f5;font-weight:600;width:40%;border-radius:4px 0 0 0;">E-mail</td><td style="padding:8px 12px;background:#f0f2f5;font-weight:700;color:#1a1a2e;">${elderSafeEmail}</td></tr>
          <tr><td style="padding:8px 12px;font-weight:600;">Adgangskode</td><td style="padding:8px 12px;font-family:monospace;font-size:15px;font-weight:700;color:#1a1a2e;">${password}</td></tr>
        </table>
        <div style="text-align:center;margin-bottom:28px;">
          <a href="${loginUrl}" style="display:inline-block;padding:16px 36px;background:#1a1a2e;color:#fff;text-decoration:none;border-radius:8px;font-weight:700;font-size:16px;">
            Log ind på ElderSafe &rarr;
          </a>
        </div>
        <p style="font-size:12px;color:#aaa;text-align:center;margin:0;">
          Du kan ændre din adgangskode i Simply.com kontrolpanelet. Dette link er personligt og kun til dig.
        </p>
      </div>
    </div>`
      : `
    <div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:24px;">
      <div style="background:#1a1a2e;padding:20px 24px;border-radius:10px 10px 0 0;text-align:center;">
        <span style="font-size:20px;font-weight:800;color:#fff;letter-spacing:0.1em;">ELDERSAFE</span>
      </div>
      <div style="background:#f7f8fa;padding:32px 24px;border-radius:0 0 10px 10px;border:1px solid #e8eaed;border-top:none;">
        <div style="width:60px;height:60px;background:#1a7a4a;border-radius:50%;display:flex;align-items:center;justify-content:center;margin:0 auto 20px;font-size:26px;color:#fff;text-align:center;line-height:60px;">&#128231;</div>
        <h2 style="color:#1a1a2e;text-align:center;margin:0 0 12px;">Your ElderSafe email is ready</h2>
        <p style="color:#555;font-size:15px;line-height:1.65;text-align:center;margin:0 0 28px;">
          Your personal ElderSafe email address is now active. Log in with the details below.
        </p>
        <table style="border-collapse:collapse;width:100%;margin:0 0 24px;font-size:14px;">
          <tr><td style="padding:8px 12px;background:#f0f2f5;font-weight:600;width:40%;border-radius:4px 0 0 0;">Email</td><td style="padding:8px 12px;background:#f0f2f5;font-weight:700;color:#1a1a2e;">${elderSafeEmail}</td></tr>
          <tr><td style="padding:8px 12px;font-weight:600;">Password</td><td style="padding:8px 12px;font-family:monospace;font-size:15px;font-weight:700;color:#1a1a2e;">${password}</td></tr>
        </table>
        <div style="text-align:center;margin-bottom:28px;">
          <a href="${loginUrl}" style="display:inline-block;padding:16px 36px;background:#1a1a2e;color:#fff;text-decoration:none;border-radius:8px;font-weight:700;font-size:16px;">
            Log in to ElderSafe &rarr;
          </a>
        </div>
        <p style="font-size:12px;color:#aaa;text-align:center;margin:0;">
          You can change your password in the Simply.com control panel. This link is personal and only for you.
        </p>
      </div>
    </div>`;

  await transporter.sendMail({
    from: `"ElderSafe" <${SMTP_FROM}>`,
    to: elderSafeEmail,
    subject,
    html,
  });
}

export async function sendLoginLink(opts: {
  contact: string;
  lang: string;
  loginToken: string;
  baseUrl: string;
}) {
  if (!SMTP_USER || !SMTP_PASS) return;
  const { contact, lang, loginToken, baseUrl } = opts;
  const isEmail = contact.includes("@");
  if (!isEmail) return;

  const loginUrl = `${baseUrl}/?lt=${loginToken}`;

  const subject =
    lang === "DK"
      ? "Dit ElderSafe login-link"
      : "Your ElderSafe login link";

  const html =
    lang === "DK"
      ? `
    <div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:24px;">
      <div style="background:#1a1a2e;padding:20px 24px;border-radius:10px 10px 0 0;text-align:center;">
        <span style="font-size:20px;font-weight:800;color:#fff;letter-spacing:0.1em;">ELDERSAFE</span>
      </div>
      <div style="background:#f7f8fa;padding:32px 24px;border-radius:0 0 10px 10px;border:1px solid #e8eaed;border-top:none;">
        <div style="width:60px;height:60px;background:#1a7a4a;border-radius:50%;display:flex;align-items:center;justify-content:center;margin:0 auto 20px;font-size:26px;color:#fff;text-align:center;line-height:60px;">&#128273;</div>
        <h2 style="color:#1a1a2e;text-align:center;margin:0 0 12px;">Dit login-link</h2>
        <p style="color:#555;font-size:15px;line-height:1.65;text-align:center;margin:0 0 28px;">
          Du (eller nogen på dine vegne) har anmodet om et login-link til ElderSafe. Klik på knappen nedenfor for at logge ind.
        </p>
        <div style="text-align:center;margin-bottom:28px;">
          <a href="${loginUrl}" style="display:inline-block;padding:16px 36px;background:#1a1a2e;color:#fff;text-decoration:none;border-radius:8px;font-weight:700;font-size:16px;">
            Log ind på ElderSafe &rarr;
          </a>
        </div>
        <p style="font-size:12px;color:#aaa;text-align:center;margin:0;">
          Linket er personligt og udløber om 24 timer. Du kan anmode om et nyt link når som helst.
        </p>
      </div>
    </div>`
      : `
    <div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:24px;">
      <div style="background:#1a1a2e;padding:20px 24px;border-radius:10px 10px 0 0;text-align:center;">
        <span style="font-size:20px;font-weight:800;color:#fff;letter-spacing:0.1em;">ELDERSAFE</span>
      </div>
      <div style="background:#f7f8fa;padding:32px 24px;border-radius:0 0 10px 10px;border:1px solid #e8eaed;border-top:none;">
        <div style="width:60px;height:60px;background:#1a7a4a;border-radius:50%;display:flex;align-items:center;justify-content:center;margin:0 auto 20px;font-size:26px;color:#fff;text-align:center;line-height:60px;">&#128273;</div>
        <h2 style="color:#1a1a2e;text-align:center;margin:0 0 12px;">Your login link</h2>
        <p style="color:#555;font-size:15px;line-height:1.65;text-align:center;margin:0 0 28px;">
          You (or someone on your behalf) requested a login link for ElderSafe. Click the button below to log in.
        </p>
        <div style="text-align:center;margin-bottom:28px;">
          <a href="${loginUrl}" style="display:inline-block;padding:16px 36px;background:#1a1a2e;color:#fff;text-decoration:none;border-radius:8px;font-weight:700;font-size:16px;">
            Log in to ElderSafe &rarr;
          </a>
        </div>
        <p style="font-size:12px;color:#aaa;text-align:center;margin:0;">
          This link is personal and expires in 24 hours. You can request a new link at any time.
        </p>
      </div>
    </div>`;

  await transporter.sendMail({
    from: `"ElderSafe" <${SMTP_FROM}>`,
    to: contact,
    subject,
    html,
  });
}

export async function sendProvisioningNotification(opts: {
  membershipNumber: string;
  elderSafeEmail: string;
  password: string;
  memberContact: string;
}) {
  if (!SMTP_USER || !SMTP_PASS) return;
  const { membershipNumber, elderSafeEmail, password, memberContact } = opts;

  const html = `
    <div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:24px;">
      <div style="background:#1a1a2e;padding:20px 24px;border-radius:10px 10px 0 0;text-align:center;">
        <span style="font-size:18px;font-weight:800;color:#fff;letter-spacing:0.1em;">ELDERSAFE — Action Required</span>
      </div>
      <div style="background:#fff8ed;padding:28px 24px;border-radius:0 0 10px 10px;border:1px solid #fde68a;border-top:none;">
        <h2 style="color:#92400e;margin:0 0 12px;">📬 Create email account manually</h2>
        <p style="color:#555;font-size:14px;line-height:1.6;margin:0 0 20px;">
          A new member has been approved. The Simply.com API does not support automatic email provisioning — please create the account in the
          <a href="https://www.simply.com/controlpanel/" style="color:#1a1a2e;font-weight:700;">Simply.com control panel</a>.
        </p>
        <table style="border-collapse:collapse;width:100%;margin:0 0 20px;font-size:14px;">
          <tr><td style="padding:8px 12px;background:#f0f2f5;font-weight:600;width:40%;border-radius:4px 0 0 0;">Membership #</td><td style="padding:8px 12px;background:#f0f2f5;">${membershipNumber}</td></tr>
          <tr><td style="padding:8px 12px;font-weight:600;">Member contact</td><td style="padding:8px 12px;">${memberContact}</td></tr>
          <tr><td style="padding:8px 12px;background:#f0f2f5;font-weight:600;">Email to create</td><td style="padding:8px 12px;background:#f0f2f5;font-weight:700;color:#1a1a2e;">${elderSafeEmail}</td></tr>
          <tr><td style="padding:8px 12px;font-weight:600;">Password</td><td style="padding:8px 12px;font-family:monospace;font-size:15px;font-weight:700;color:#1a1a2e;">${password}</td></tr>
          <tr><td style="padding:8px 12px;background:#f0f2f5;font-weight:600;">Quota</td><td style="padding:8px 12px;background:#f0f2f5;">50 MB</td></tr>
        </table>
        <p style="font-size:12px;color:#aaa;margin:0;">Once created, the member's dashboard will show this address. The password above was generated for their first login — they can change it later.</p>
      </div>
    </div>`;

  await transporter.sendMail({
    from: `"ElderSafe" <${SMTP_FROM}>`,
    to: ADMIN_EMAIL,
    subject: `⚙️ Action required — create email: ${elderSafeEmail}`,
    html,
  });
}
