import { Router, type IRouter } from "express";
import { eq, desc } from "drizzle-orm";
import { db, membersTable, aeldresagenStatsTable } from "@workspace/db";

const router: IRouter = Router();

router.get("/dashboard", async (req, res) => {
  const { token } = req.query as { token?: string };

  if (!token) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }

  const members = await db
    .select()
    .from(membersTable)
    .where(eq(membersTable.loginToken, token))
    .limit(1);

  if (members.length === 0 || members[0].status !== "approved") {
    res.status(401).json({ error: "Invalid session" });
    return;
  }

  const member = members[0];

  const stats = await db
    .select()
    .from(aeldresagenStatsTable)
    .orderBy(desc(aeldresagenStatsTable.fetchedAt))
    .limit(1);

  const latestStats = stats[0] ?? { aktive: 0, frivillige: 0, distrikter: 0, fetchedAt: null };

  const lastSignal = member.lastSignalAt;
  const hasCheckedIn = lastSignal
    ? new Date(lastSignal).toISOString().slice(0, 10) === new Date().toISOString().slice(0, 10)
    : false;

  res.json({
    membershipNumber: member.membershipNumber,
    elderSafeEmail: member.elderSafeEmail ?? `${member.membershipNumber}@eldersafe.dk`,
    walletSatoshis: member.walletSatoshis,
    walletEvents: member.walletEvents,
    mentalAnchorDkk: member.mentalAnchorDkk,
    invitationsLeft: member.invitationsLeft,
    toggleSmsEscalation: member.toggleSmsEscalation,
    toggleNeighborAlert: member.toggleNeighborAlert,
    hasCheckedIn,
    currentStreak: member.currentStreak,
    totalSignals: member.totalSignals,
    stats: {
      aktive: latestStats.aktive,
      frivillige: latestStats.frivillige,
      distrikter: latestStats.distrikter,
      fetchedAt: latestStats.fetchedAt,
    },
  });
});

router.patch("/dashboard/toggles", async (req, res) => {
  const { token, toggleSmsEscalation, toggleNeighborAlert } = req.body as {
    token?: string;
    toggleSmsEscalation?: boolean;
    toggleNeighborAlert?: boolean;
  };

  if (!token) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }

  const members = await db
    .select()
    .from(membersTable)
    .where(eq(membersTable.loginToken, token))
    .limit(1);

  if (members.length === 0 || members[0].status !== "approved") {
    res.status(401).json({ error: "Invalid session" });
    return;
  }

  const updates: Partial<typeof membersTable.$inferInsert> = {};
  if (typeof toggleSmsEscalation === "boolean") updates.toggleSmsEscalation = toggleSmsEscalation;
  if (typeof toggleNeighborAlert === "boolean") updates.toggleNeighborAlert = toggleNeighborAlert;

  await db.update(membersTable).set(updates).where(eq(membersTable.loginToken, token));
  res.json({ ok: true });
});

export default router;
