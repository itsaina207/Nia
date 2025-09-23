import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

export const paymentLogs = pgTable("payment_logs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  phone: text("phone").notNull(),
  amount: integer("amount").notNull(),
  tokensMinted: integer("tokens_minted").notNull(),
  transactionId: text("transaction_id").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertPaymentLogSchema = createInsertSchema(paymentLogs).pick({
  phone: true,
  amount: true,
  tokensMinted: true,
  transactionId: true,
});

export type InsertPaymentLog = z.infer<typeof insertPaymentLogSchema>;
export type PaymentLog = typeof paymentLogs.$inferSelect;
