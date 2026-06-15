import { Router, type IRouter } from "express";
import { eq, and, gte } from "drizzle-orm";
import { db, membersTable, lifeSignalsTable } from "@workspace/db";

const router: IRouter = Router();

function getStartOfDay() {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  return d;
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

function isSameDay(a: Date | string, b: Date | string): boolean {
  const da = new Date(a);
  const db = new Date(b);
  return (
    da.getUTCFullYear() === db.getUTCFullYear() &&
    da.getUTCMonth() === db.getUTCMonth() &&
    da.getUTCDate() === db.getUTCDate()
  );
}

// GET: check today's status
router.get("/checkin/status", async (req, res) => {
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
  const hasCheckedIn = member.lastSignalAt ? isSameDay(member.lastSignalAt, new Date()) : false;

  res.json({
    hasCheckedIn,
    currentStreak: member.currentStreak,
    totalSignals: member.totalSignals,
    totalSatoshis: member.walletSatoshis,
  });
});

// POST: submit daily check-in
router.post("/checkin", async (req, res) => {
  const { token, safetyAnswer, surveyAnswer } = req.body as {
    token?: string;
    safetyAnswer?: boolean;
    surveyAnswer?: string;
  };

  if (!token || typeof safetyAnswer !== "boolean") {
    res.status(400).json({ error: "token and safetyAnswer are required" });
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

  // Prevent double check-in on same day
  if (member.lastSignalAt && isSameDay(member.lastSignalAt, new Date())) {
    res.status(429).json({ error: "Already checked in today" });
    return;
  }

  // Calculate streak
  let newStreak = 1;
  if (member.lastSignalAt && isYesterday(member.lastSignalAt)) {
    newStreak = member.currentStreak + 1;
  }
  const newLongestStreak = Math.max(member.longestStreak, newStreak);

  // Crisis: if safetyAnswer is false, trigger crisis (log for now)
  const crisisTriggered = !safetyAnswer;
  if (crisisTriggered) {
    req.log.warn({ membershipNumber: member.membershipNumber }, "CRISIS triggered — member answered NEJ on safety check");
  }

  // Bonus satoshi for survey
  const surveyBonus = surveyAnswer ? 25 : 0;
  const totalBonus = surveyBonus;

  // Record the life signal
  const [signal] = await db
    .insert(lifeSignalsTable)
    .values({
      memberId: member.id,
      safetyAnswer,
      crisisTriggered,
      surveyQuestion: surveyAnswer ? "Har du det godt i dag?" : null,
      surveyAnswer: surveyAnswer ?? null,
      surveyBonusSat: surveyBonus,
      streakDay: newStreak,
    })
    .returning();

  // Update member stats
  await db
    .update(membersTable)
    .set({
      lastSignalAt: new Date(),
      currentStreak: newStreak,
      longestStreak: newLongestStreak,
      totalSignals: member.totalSignals + 1,
      walletSatoshis: member.walletSatoshis + totalBonus,
    })
    .where(eq(membersTable.id, member.id));

  res.json({
    success: true,
    crisisTriggered,
    streak: newStreak,
    bonusSat: totalBonus,
    totalSignals: member.totalSignals + 1,
    totalSatoshis: member.walletSatoshis + totalBonus,
  });
});

export default router;
