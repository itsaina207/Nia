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

export const tokenOperations = pgTable("token_operations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tokenId: text("token_id").notNull(),
  operation: text("operation").notNull(), // "mint" or "burn"
  amount: text("amount").notNull(),
  transactionId: text("transaction_id").notNull(),
  supplyBefore: text("supply_before"),
  supplyAfter: text("supply_after"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertTokenOperationSchema = createInsertSchema(tokenOperations).pick({
  tokenId: true,
  operation: true,
  amount: true,
  transactionId: true,
  supplyBefore: true,
  supplyAfter: true,
});

export type InsertTokenOperation = z.infer<typeof insertTokenOperationSchema>;
export type TokenOperation = typeof tokenOperations.$inferSelect;

export const registrations = pgTable("registrations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  walletAddress: text("wallet_address").notNull().unique(),
  phoneNumber: text("phone_number").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertRegistrationSchema = createInsertSchema(registrations).pick({
  walletAddress: true,
  phoneNumber: true,
});

export type InsertRegistration = z.infer<typeof insertRegistrationSchema>;
export type Registration = typeof registrations.$inferSelect;

export const admins = pgTable("admins", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: text("email").notNull().unique(),
  password: text("password").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertAdminSchema = createInsertSchema(admins).pick({
  email: true,
  password: true,
});

export type InsertAdmin = z.infer<typeof insertAdminSchema>;
export type Admin = typeof admins.$inferSelect;
