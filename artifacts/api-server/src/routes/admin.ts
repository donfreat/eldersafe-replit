import { Router, type IRouter } from "express";
import { eq, and, desc, sql } from "drizzle-orm";
import { randomUUID } from "crypto";
import { db, membersTable, lifeSignalsTable } from "@workspace/db";
import { sendEmailCredentialsToMember, sendApprovalConfirmation, sendProvisioningNotification } from "../lib/email";
import { provisionEmail } from "../lib/simply";

const router: IRouter = Router();

const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? "eldersafe2026";

function getBaseUrl(req: Parameters<Parameters<IRouter["post"]>[1]>[0]): string {
  const prodDomains = process.env.REPLIT_DOMAINS;
  if (prodDomains) {
    const first = prodDomains.split(",")[0].trim();
    return `https://${first}`;
  }
  if (process.env.BASE_URL) {
    return process.env.BASE_URL;
  }
  const forwardedHost = req.get("x-forwarded-host");
  if (forwardedHost) {
    return `https://${forwardedHost.split(",")[0].trim()}`;
  }
  return `${req.protocol}://${req.get("host")}`;
}

function isToday(date: Date | string | null): boolean {
  if (!date) return false;
  const d = new Date(date);
  const now = new Date();
  return (
    d.getUTCFullYear() === now.getUTCFullYear() &&
    d.getUTCMonth() === now.getUTCMonth() &&
    d.getUTCDate() === now.getUTCDate()
  );
}

function isYesterday(date: Date | string | null): boolean {
  if (!date) return false;
  const d = new Date(date);
  const yesterday = new Date();
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  yesterday.setUTCHours(0, 0, 0, 0);
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  return d.getTime() >= yesterday.getTime() && d.getTime() < today.getTime();
}

// Admin member verification (7777777777 + password)
router.post("/admin/verify", async (req, res) => {
  const { membershipNumber, password } = req.body as { membershipNumber?: string; password?: string };
  if (membershipNumber !== "7777777777" || password !== ADMIN_PASSWORD) {
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }

  const rows = await db
    .select()
    .from(membersTable)
    .where(eq(membersTable.membershipNumber, "7777777777"))
    .limit(1);

  if (rows.length === 0) {
    // Create admin member on first login with a fresh login token
    const freshLoginToken = randomUUID();
    const [newMember] = await db
      .insert(membersTable)
      .values({
        membershipNumber: "7777777777",
        contact: "7777777777@eldersafe.dk",
        lang: "DK",
        status: "approved",
        loginToken: freshLoginToken,
        elderSafeEmail: "7777777777@eldersafe.dk",
        emailPassword: ADMIN_PASSWORD,
        emailProvisioned: true,
        walletSatoshis: 5000,
        mentalAnchorDkk: 100,
        invitationsLeft: 5,
        toggleSmsEscalation: true,
        toggleNeighborAlert: false,
      })
      .returning();

    res.json({ status: "approved", membershipNumber: "7777777777", loginToken: newMember.loginToken });
    return;
  }

  const member = rows[0];
  if (member.status !== "approved") {
    res.status(401).json({ error: "Admin account not approved" });
    return;
  }

  // Generate fresh login token for admin
  const freshLoginToken = randomUUID();
  await db
    .update(membersTable)
    .set({ loginToken: freshLoginToken })
    .where(eq(membersTable.membershipNumber, "7777777777"));

  res.json({ status: "approved", membershipNumber: "7777777777", loginToken: freshLoginToken });
});

// Simple admin auth (for direct /admin route access)
router.post("/admin/auth", async (req, res) => {
  const { password } = req.body as { password?: string };
  if (password === ADMIN_PASSWORD) {
    res.json({ ok: true, token: "admin" });
  } else {
    res.status(401).json({ error: "Invalid password" });
  }
});

// High-level stats
router.get("/admin/stats", async (req, res) => {
  const all = await db.select().from(membersTable);
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  const total = all.length;
  const pending = all.filter(m => m.status === "pending").length;
  const approved = all.filter(m => m.status === "approved").length;
  const denied = all.filter(m => m.status === "denied").length;
  const checkinsToday = all.filter(m => isToday(m.lastSignalAt)).length;
  const unprovisioned = all.filter(m => m.status === "approved" && !m.emailProvisioned).length;

  res.json({ total, pending, approved, denied, checkinsToday, unprovisioned });
});

// All members with check-in status
router.get("/admin/members", async (req, res) => {
  const rows = await db
    .select()
    .from(membersTable)
    .orderBy(desc(membersTable.createdAt));

  const enriched = rows.map(m => ({
    ...m,
    lastSignalStatus: isToday(m.lastSignalAt)
      ? "today"
      : isYesterday(m.lastSignalAt)
      ? "yesterday"
      : m.lastSignalAt
      ? "missed"
      : "none",
    daysSinceSignal: m.lastSignalAt
      ? Math.floor((new Date().getTime() - new Date(m.lastSignalAt).getTime()) / (1000 * 60 * 60 * 24))
      : null,
  }));

  res.json(enriched);
});

// Recent life signals (last 7 days)
router.get("/admin/checkins", async (req, res) => {
  const since = new Date();
  since.setUTCDate(since.getUTCDate() - 7);
  since.setUTCHours(0, 0, 0, 0);

  const rows = await db
    .select()
    .from(lifeSignalsTable)
    .where(sql`${lifeSignalsTable.signalAt} >= ${since}`)
    .orderBy(desc(lifeSignalsTable.signalAt));

  res.json(rows);
});

// Crisis alerts (last 30 days)
router.get("/admin/crisis", async (req, res) => {
  const since = new Date();
  since.setUTCDate(since.getUTCDate() - 30);
  since.setUTCHours(0, 0, 0, 0);

  const rows = await db
    .select()
    .from(lifeSignalsTable)
    .where(
      and(
        eq(lifeSignalsTable.crisisTriggered, true),
        sql`${lifeSignalsTable.signalAt} >= ${since}`
      )
    )
    .orderBy(desc(lifeSignalsTable.signalAt));

  res.json(rows);
});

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

// Admin approve/deny member directly
router.post("/admin/review", async (req, res) => {
  const { membershipNumber, action } = req.body as { membershipNumber?: string; action?: string };
  if (!membershipNumber?.trim() || !["accept", "deny"].includes(action ?? "")) {
    res.status(400).json({ error: "membershipNumber and action (accept|deny) required" });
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
  if (member.status !== "pending") {
    res.status(400).json({ error: "Member is already reviewed" });
    return;
  }

  const newStatus = action === "accept" ? "approved" : "denied";
  const loginToken = newStatus === "approved" ? randomUUID() : null;

  // Provision eldersafe.dk email
  let elderSafeEmail: string | null = null;
  let provisionPassword: string | null = null;
  if (newStatus === "approved") {
    try {
      const provision = await provisionEmail(member.membershipNumber);
      elderSafeEmail = provision.email;
      provisionPassword = provision.password;
    } catch (err) {
      req.log.error(err, "Email provisioning failed during admin review");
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
    .where(eq(membersTable.membershipNumber, member.membershipNumber));

  // Send approval confirmation
  if (newStatus === "approved" && loginToken && member.contact.includes("@")) {
    try {
      await sendApprovalConfirmation({
        contact: member.contact,
        lang: member.lang ?? "DK",
        loginToken,
        baseUrl: getBaseUrl(req),
      });
    } catch (err) {
      req.log.error(err, "Failed to send approval confirmation");
    }
  }

  // Notify admin of manual provisioning
  if (newStatus === "approved" && elderSafeEmail && provisionPassword && !member.emailProvisioned) {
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

  res.json({ success: true, status: newStatus, membershipNumber: member.membershipNumber });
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

  // If email credentials are missing, provision them now via Simply.com
  let elderSafeEmail = member.elderSafeEmail;
  let emailPassword = member.emailPassword;

  if (!elderSafeEmail || !emailPassword) {
    try {
      const provision = await provisionEmail(member.membershipNumber);
      elderSafeEmail = provision.email;
      emailPassword = provision.password;
      await db
        .update(membersTable)
        .set({ elderSafeEmail, emailPassword })
        .where(eq(membersTable.membershipNumber, member.membershipNumber));
    } catch (err) {
      req.log.error(err, "Email provisioning failed in provision-email endpoint");
      res.status(500).json({ error: "Failed to provision email credentials" });
      return;
    }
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
        elderSafeEmail: elderSafeEmail!,
        password: emailPassword!,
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

// Delete a member permanently
router.delete("/admin/members/:membershipNumber", async (req, res) => {
  const { membershipNumber } = req.params;
  if (!membershipNumber?.trim()) {
    res.status(400).json({ error: "membershipNumber is required" });
    return;
  }

  const rows = await db
    .select({ id: membersTable.id })
    .from(membersTable)
    .where(eq(membersTable.membershipNumber, membershipNumber.trim()))
    .limit(1);

  if (rows.length === 0) {
    res.status(404).json({ error: "Member not found" });
    return;
  }

  // Delete life signals first (FK constraint), then member
  await db
    .delete(lifeSignalsTable)
    .where(eq(lifeSignalsTable.memberId, rows[0].id));

  await db
    .delete(membersTable)
    .where(eq(membersTable.membershipNumber, membershipNumber.trim()));

  req.log.info({ membershipNumber }, "Member deleted by admin");
  res.json({ success: true, membershipNumber });
});

export default router;
