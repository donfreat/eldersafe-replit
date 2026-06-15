import { Router, type IRouter } from "express";
import { eq, and } from "drizzle-orm";
import { db, membersTable } from "@workspace/db";
import { sendEmailCredentialsToMember } from "../lib/email";

const router: IRouter = Router();

function getBaseUrl(req: Parameters<Parameters<IRouter["post"]>[1]>[0]): string {
  const forwardedHost = req.get("x-forwarded-host");
  if (forwardedHost) {
    return `https://${forwardedHost.split(",")[0].trim()}`;
  }
  return `${req.protocol}://${req.get("host")}`;
}

// List approved members whose email is not yet provisioned
router.get("/admin/unprovisioned", async (req, res) => {
  const rows = await db
    .select()
    .from(membersTable)
    .where(
      and(
        eq(membersTable.status, "approved"),
        eq(membersTable.emailProvisioned, false)
      )
    );

  res.json(rows);
});

// Mark member email as provisioned and send credentials
router.post("/admin/provision-email", async (req, res) => {
  const { membershipNumber } = req.body as { membershipNumber?: string };
  if (!membershipNumber?.trim()) {
    res.status(400).json({ error: "membershipNumber is required" });
    return;
  }

  const rows = await db
    .select()
    .from(membersTable)
    .where(eq(membersTable.membershipNumber, membershipNumber.trim()))
    .limit(1);

  if (rows.length === 0) {
    res.status(404).json({ error: "Member not found" });
    return;
  }

  const member = rows[0];

  if (member.status !== "approved") {
    res.status(400).json({ error: "Member is not approved" });
    return;
  }

  if (member.emailProvisioned) {
    res.status(400).json({ error: "Email already provisioned" });
    return;
  }

  if (!member.elderSafeEmail || !member.emailPassword) {
    res.status(400).json({ error: "No email credentials stored for this member" });
    return;
  }

  // Mark as provisioned
  await db
    .update(membersTable)
    .set({ emailProvisioned: true })
    .where(eq(membersTable.membershipNumber, member.membershipNumber));

  // Send credentials to member
  if (member.loginToken) {
    try {
      await sendEmailCredentialsToMember({
        elderSafeEmail: member.elderSafeEmail,
        password: member.emailPassword,
        lang: member.lang ?? "DK",
        loginToken: member.loginToken,
        baseUrl: getBaseUrl(req),
      });
    } catch (err) {
      req.log.error(err, "Failed to send email credentials to member");
    }
  }

  res.json({ success: true, membershipNumber: member.membershipNumber });
});

export default router;
