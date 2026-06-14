import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, membersTable } from "@workspace/db";
import { sendReviewEmail, sendApprovalConfirmation } from "../lib/email";

const router: IRouter = Router();

function getBaseUrl(req: Parameters<Parameters<IRouter["post"]>[1]>[0]): string {
  const domains = process.env.REPLIT_DOMAINS;
  if (domains) {
    return `https://${domains.split(",")[0].trim()}`;
  }
  return `${req.protocol}://${req.get("host")}`;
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

  const existing = await db
    .select()
    .from(membersTable)
    .where(eq(membersTable.membershipNumber, membershipNumber.trim()))
    .limit(1);

  if (existing.length > 0) {
    const member = existing[0];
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
    res.status(400).send(reviewPage("Invalid link.", false));
    return;
  }

  const existing = await db
    .select()
    .from(membersTable)
    .where(eq(membersTable.reviewToken, token))
    .limit(1);

  if (existing.length === 0) {
    res.status(404).send(reviewPage("Request not found or already reviewed.", false));
    return;
  }

  const member = existing[0];

  if (member.status !== "pending") {
    res.send(reviewPage(`Already reviewed — status is <strong>${member.status}</strong>.`, true));
    return;
  }

  const newStatus = action === "accept" ? "approved" : "denied";

  await db
    .update(membersTable)
    .set({ status: newStatus, reviewedAt: new Date() })
    .where(eq(membersTable.reviewToken, token));

  if (newStatus === "approved") {
    try {
      await sendApprovalConfirmation({ contact: member.contact, lang: member.lang });
    } catch (err) {
      req.log.error(err, "Failed to send approval confirmation");
    }
  }

  const message =
    newStatus === "approved"
      ? `✓ Approved — <strong>${member.membershipNumber}</strong> (${member.contact})`
      : `✗ Denied — <strong>${member.membershipNumber}</strong> (${member.contact})`;

  res.send(reviewPage(message, true));
});

function reviewPage(message: string, ok: boolean): string {
  const color = ok ? "#1a7a4a" : "#c0392b";
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>ElderSafe Review</title>
<style>body{font-family:sans-serif;background:#f0f2f5;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;}
.card{background:#fff;border-radius:12px;padding:40px;max-width:480px;text-align:center;box-shadow:0 4px 24px rgba(0,0,0,.08);}
h2{color:#1a1a2e;margin-bottom:16px;}p{color:#555;font-size:15px;line-height:1.6;}
.badge{display:inline-block;padding:8px 20px;border-radius:20px;background:${color};color:#fff;font-weight:700;margin-top:16px;}</style>
</head>
<body><div class="card">
<h2>ElderSafe</h2>
<p>${message}</p>
<span class="badge">${ok ? "Done" : "Error"}</span>
</div></body></html>`;
}

export default router;
