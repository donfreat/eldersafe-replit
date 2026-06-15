import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { randomUUID } from "crypto";
import { db, membersTable } from "@workspace/db";
import { sendReviewEmail, sendApprovalConfirmation, sendLoginLink, sendProvisioningNotification } from "../lib/email";
import { provisionEmail } from "../lib/simply";

const router: IRouter = Router();

function getBaseUrl(req: Parameters<Parameters<IRouter["post"]>[1]>[0]): string {
  // 1. Production domain — always correct for email links
  const prodDomains = process.env.REPLIT_DOMAINS;
  if (prodDomains) {
    const first = prodDomains.split(",")[0].trim();
    return `https://${first}`;
  }
  // 2. Explicit override
  if (process.env.BASE_URL) {
    return process.env.BASE_URL;
  }
  // 3. Forwarded host (dev proxy)
  const forwardedHost = req.get("x-forwarded-host");
  if (forwardedHost) {
    return `https://${forwardedHost.split(",")[0].trim()}`;
  }
  return `${req.protocol}://${req.get("host")}`;
}

function isValidContact(contact: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const mobileRegex = /^\+45\d{8}$/;
  return emailRegex.test(contact) || mobileRegex.test(contact);
}

router.post("/verify", async (req, res) => {
  const { membershipNumber, contact, lang } = req.body as {
    membershipNumber?: string;
    contact?: string;
    lang?: string;
  };

  if (!membershipNumber?.trim() || !contact?.trim()) {
    res.status(400).json({ error: "Both fields are required" });
    return;
  }

  if (!isValidContact(contact.trim())) {
    res.status(400).json({ error: "Invalid contact format" });
    return;
  }

  const existing = await db
    .select()
    .from(membersTable)
    .where(eq(membersTable.membershipNumber, membershipNumber.trim()))
    .limit(1);

  if (existing.length > 0) {
    const member = existing[0];

    // If already approved and contact is email, generate a fresh login link
    if (member.status === "approved" && member.contact.includes("@")) {
      const freshLoginToken = randomUUID();
      await db
        .update(membersTable)
        .set({ loginToken: freshLoginToken })
        .where(eq(membersTable.membershipNumber, member.membershipNumber));

      try {
        await sendLoginLink({
          contact: member.contact,
          lang: member.lang ?? "DK",
          loginToken: freshLoginToken,
          baseUrl: getBaseUrl(req),
        });
      } catch (err) {
        req.log.error(err, "Failed to send login link to existing member");
      }
    }

    res.json({ status: member.status });
    return;
  }

  const [newMember] = await db
    .insert(membersTable)
    .values({
      membershipNumber: membershipNumber.trim(),
      contact: contact.trim(),
      lang: lang ?? "DK",
    })
    .returning();

  try {
    await sendReviewEmail({
      membershipNumber: newMember.membershipNumber,
      contact: newMember.contact,
      reviewToken: newMember.reviewToken,
      lang: newMember.lang,
      baseUrl: getBaseUrl(req),
    });
  } catch (err) {
    req.log.error(err, "Failed to send review email");
  }

  res.json({ status: "new" });
});

router.get("/review", async (req, res) => {
  const { token, action } = req.query as { token?: string; action?: string };

  if (!token || !["accept", "deny"].includes(action ?? "")) {
    res.status(400).send(reviewPage("Invalid or missing link parameters.", false));
    return;
  }

  const existing = await db
    .select()
    .from(membersTable)
    .where(eq(membersTable.reviewToken, token))
    .limit(1);

  if (existing.length === 0) {
    res.status(404).send(reviewPage("Request not found.", false));
    return;
  }

  const member = existing[0];

  if (member.status !== "pending") {
    res.send(reviewPage("", true, {
      alreadyDone: true,
      membershipNumber: member.membershipNumber,
      contact: member.contact,
    }));
    return;
  }

  const newStatus = action === "accept" ? "approved" : "denied";
  const loginToken = newStatus === "approved" ? randomUUID() : null;

  // Provision eldersafe.dk email account
  let elderSafeEmail: string | null = null;
  let provisionPassword: string | null = null;
  let provisionedViaApi = false;

  if (newStatus === "approved") {
    try {
      const provision = await provisionEmail(member.membershipNumber);
      elderSafeEmail = provision.email;
      provisionPassword = provision.password;
      provisionedViaApi = provision.provisioned;
      req.log.info({ email: elderSafeEmail, provisioned: provisionedViaApi }, "Email provisioning result");
    } catch (err) {
      req.log.error(err, "Email provisioning failed");
    }
  }

  await db
    .update(membersTable)
    .set({
      status: newStatus,
      reviewedAt: new Date(),
      ...(loginToken ? { loginToken } : {}),
      ...(elderSafeEmail ? { elderSafeEmail } : {}),
      ...(provisionPassword ? { emailPassword: provisionPassword } : {}),
      ...(newStatus === "approved" ? { walletSatoshis: 5000 } : {}),
    })
    .where(eq(membersTable.reviewToken, token));

  if (newStatus === "approved" && loginToken) {
    try {
      await sendApprovalConfirmation({
        contact: member.contact,
        lang: member.lang,
        loginToken,
        baseUrl: getBaseUrl(req),
      });
    } catch (err) {
      req.log.error(err, "Failed to send approval confirmation");
    }

    // If email wasn't provisioned via API, notify admin to create it manually
    if (!provisionedViaApi && elderSafeEmail && provisionPassword) {
      try {
        await sendProvisioningNotification({
          membershipNumber: member.membershipNumber,
          elderSafeEmail,
          password: provisionPassword,
          memberContact: member.contact,
        });
      } catch (err) {
        req.log.error(err, "Failed to send provisioning notification");
      }
    }
  }

  res.send(reviewPage("", true, {
    action: action as string,
    membershipNumber: member.membershipNumber,
    contact: member.contact,
  }));
});

router.get("/login", async (req, res) => {
  const { token } = req.query as { token?: string };

  if (!token) {
    res.status(400).json({ error: "Missing token" });
    return;
  }

  const existing = await db
    .select()
    .from(membersTable)
    .where(eq(membersTable.loginToken, token))
    .limit(1);

  if (existing.length === 0 || existing[0].status !== "approved") {
    res.status(404).json({ error: "Invalid or expired login link" });
    return;
  }

  const member = existing[0];
  res.json({ status: "approved", membershipNumber: member.membershipNumber });
});

function reviewPage(message: string, ok: boolean, opts?: { action?: string; membershipNumber?: string; contact?: string; alreadyDone?: boolean }): string {
  const isApproved = opts?.action === "accept";
  const isDenied = opts?.action === "deny";
  const alreadyDone = opts?.alreadyDone ?? false;

  const iconBg = isApproved ? "#1a7a4a" : isDenied ? "#c0392b" : "#d4820a";
  const icon = isApproved ? "✓" : isDenied ? "✗" : "!";
  const headline = alreadyDone
    ? "Already reviewed"
    : isApproved
    ? "Member approved"
    : isDenied
    ? "Member denied"
    : "Something went wrong";
  const sub = alreadyDone
    ? `This member has already been reviewed.`
    : isApproved
    ? "The member will receive an email with a magic login link. They will see their approved status and digital services when they click it."
    : isDenied
    ? "The member has been notified that their request was not approved."
    : message;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>ElderSafe — Admin Review</title>
  <style>
    *{box-sizing:border-box;margin:0;padding:0;}
    body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;background:#f0f2f5;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:24px;}
    .card{background:#fff;border-radius:16px;max-width:420px;width:100%;box-shadow:0 4px 32px rgba(0,0,0,.1);overflow:hidden;}
    .header{background:#1a1a2e;padding:24px;text-align:center;}
    .wordmark{font-size:18px;font-weight:800;color:#fff;letter-spacing:0.12em;}
    .body{padding:32px 28px;text-align:center;}
    .icon-wrap{width:64px;height:64px;border-radius:50%;background:${iconBg};display:flex;align-items:center;justify-content:center;margin:0 auto 20px;font-size:28px;font-weight:700;color:#fff;line-height:64px;}
    h1{font-size:22px;font-weight:800;color:#1a1a2e;margin-bottom:12px;}
    .sub{font-size:15px;color:#555;line-height:1.65;margin-bottom:24px;}
    .meta{background:#f7f8fa;border-radius:10px;padding:14px 16px;text-align:left;margin-bottom:24px;}
    .meta-row{display:flex;justify-content:space-between;align-items:center;font-size:13px;padding:4px 0;}
    .meta-label{color:#888;font-weight:500;}
    .meta-value{color:#1a1a2e;font-weight:700;}
    .footer-note{font-size:12px;color:#aaa;margin-top:8px;}
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <div class="wordmark">ELDERSAFE</div>
    </div>
    <div class="body">
      <div class="icon-wrap">${icon}</div>
      <h1>${headline}</h1>
      <p class="sub">${sub}</p>
      ${opts?.membershipNumber ? `
      <div class="meta">
        <div class="meta-row"><span class="meta-label">Membership&nbsp;#</span><span class="meta-value">${opts.membershipNumber}</span></div>
        ${opts.contact ? `<div class="meta-row"><span class="meta-label">Contact</span><span class="meta-value">${opts.contact}</span></div>` : ""}
      </div>` : ""}
      <p class="footer-note">You can close this tab.</p>
    </div>
  </div>
</body>
</html>`;
}

export default router;
