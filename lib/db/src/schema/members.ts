import { pgTable, text, uuid, timestamp, pgEnum } from "drizzle-orm/pg-core";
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
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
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
