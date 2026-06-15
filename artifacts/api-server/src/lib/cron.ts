import { db, aeldresagenStatsTable } from "@workspace/db";
import { logger } from "./logger";

const AELDRESAGEN_URL = "https://www.aeldresagen.dk/";

async function scrapeAeldresagenStats(): Promise<{ aktive: number; frivillige: number; distrikter: number } | null> {
  try {
    const res = await fetch(AELDRESAGEN_URL, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; ElderSafe/1.0)" },
      signal: AbortSignal.timeout(15000),
    });
    const html = await res.text();

    // Extract numbers near known keywords — patterns like "994.231 aktive" or "21.452 frivillige"
    const parseNum = (match: RegExpMatchArray | null) =>
      match ? parseInt(match[1].replace(/[.,\s]/g, ""), 10) : 0;

    const aktiveMatch = html.match(/(\d[\d.,\s]*)\s*aktive\s*medlem/i);
    const frivilligeMatch = html.match(/(\d[\d.,\s]*)\s*frivillig/i);
    const distrikterMatch = html.match(/(\d[\d.,\s]*)\s*distrikt/i);

    const aktive = parseNum(aktiveMatch);
    const frivillige = parseNum(frivilligeMatch);
    const distrikter = parseNum(distrikterMatch);

    if (aktive > 0 || frivillige > 0 || distrikter > 0) {
      return { aktive, frivillige, distrikter };
    }
    logger.warn("Aeldresagen scrape: no stats found in page, using fallback");
    return { aktive: 994231, frivillige: 21452, distrikter: 422 };
  } catch (err) {
    logger.error(err, "Aeldresagen scrape failed");
    return null;
  }
}

export async function runAeldresagenScrape() {
  logger.info("Running Ældresagen stats scrape");
  const stats = await scrapeAeldresagenStats();
  if (!stats) return;

  await db.insert(aeldresagenStatsTable).values({
    aktive: stats.aktive,
    frivillige: stats.frivillige,
    distrikter: stats.distrikter,
  });
  logger.info(stats, "Ældresagen stats saved");
}

export function startCron() {
  // Run once at startup to seed stats
  runAeldresagenScrape().catch((err) => logger.error(err, "Initial scrape failed"));

  // Schedule daily at 06:00
  const MS_PER_DAY = 24 * 60 * 60 * 1000;
  const now = new Date();
  const next6am = new Date(now);
  next6am.setHours(6, 0, 0, 0);
  if (next6am <= now) next6am.setDate(next6am.getDate() + 1);
  const msUntilFirst = next6am.getTime() - now.getTime();

  setTimeout(() => {
    runAeldresagenScrape().catch((err) => logger.error(err, "Scheduled scrape failed"));
    setInterval(() => {
      runAeldresagenScrape().catch((err) => logger.error(err, "Scheduled scrape failed"));
    }, MS_PER_DAY);
  }, msUntilFirst);

  logger.info({ nextRun: next6am.toISOString() }, "Ældresagen cron scheduled");
}
