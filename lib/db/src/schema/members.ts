import { pgTable, text, uuid, timestamp, pgEnum, integer, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const memberStatusEnum = pgEnum("member_status", ["pending", "approved", "denied"]);

export const membersTable = pgTable("members", {
  id: uuid("id").primaryKey().defaultRandom(),
  membershipNumber: text("membership_number").notNull(),
  contact: text("contact").notNull(),
  status: memberStatusEnum("status").notNull().default("pending"),
  reviewToken: uuid("review_token").notNull().defaultRandom(),
  loginToken: uuid("login_token"),
  lang: text("lang").notNull().default("DK"),
  // Wallet
  walletSatoshis: integer("wallet_satoshis").notNull().default(0),
  walletEvents: integer("wallet_events").notNull().default(0),
  mentalAnchorDkk: integer("mental_anchor_dkk").notNull().default(100),
  // ElderSafe email
  elderSafeEmail: text("eldersafe_email"),
  emailPassword: text("email_password"),
  emailProvisioned: boolean("email_provisioned").notNull().default(false),
  // Smart contract toggles
  toggleSmsEscalation: boolean("toggle_sms_escalation").notNull().default(true),
  toggleNeighborAlert: boolean("toggle_neighbor_alert").notNull().default(false),
  // Invitations
  invitationsLeft: integer("invitations_left").notNull().default(1),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
});

export const aeldresagenStatsTable = pgTable("aeldresagen_stats", {
  id: uuid("id").primaryKey().defaultRandom(),
  aktive: integer("aktive").notNull().default(0),
  frivillige: integer("frivillige").notNull().default(0),
  distrikter: integer("distrikter").notNull().default(0),
  fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertMemberSchema = createInsertSchema(membersTable).omit({
  id: true,
  createdAt: true,
  reviewedAt: true,
  reviewToken: true,
  status: true,
});

export type InsertMember = z.infer<typeof insertMemberSchema>;
export type Member = typeof membersTable.$inferSelect;
export type AeldresagenStats = typeof aeldresagenStatsTable.$inferSelect;
