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
  walletAddress: text("wallet_address").notNull().unique(), // Ethereum wallet address (keep for compatibility)
  hederaAccountId: text("hedera_account_id"), // Hedera Account ID (0.0.XXXXX) for airdrops - nullable for existing records
  phoneNumber: text("phone_number").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertRegistrationSchema = createInsertSchema(registrations).pick({
  walletAddress: true,
  hederaAccountId: true,
  phoneNumber: true,
}).extend({
  // Allow flexible input - can be EVM address (0x...) or Account ID (0.0.x)
  walletInput: z.string().optional(), // Raw user input for resolution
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

// LP Token tables
export const lpTokens = pgTable("lp_tokens", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  paymentLogId: varchar("payment_log_id").notNull().references(() => paymentLogs.id),
  tokenId: text("token_id").notNull(), // LP token ID from Hedera
  baseTokenId: text("base_token_id").notNull().default("0.0.6887879"), // MGA Stablecoin
  amount: text("amount").notNull(), // Amount of LP tokens created
  phoneNumber: text("phone_number").notNull(), // Phone that can claim
  status: text("status").notNull().default("pending"), // pending, claimed
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertLpTokenSchema = createInsertSchema(lpTokens).pick({
  paymentLogId: true,
  tokenId: true,
  baseTokenId: true,
  amount: true,
  phoneNumber: true,
  status: true,
});

export type InsertLpToken = z.infer<typeof insertLpTokenSchema>;
export type LpToken = typeof lpTokens.$inferSelect;

export const lpTokenClaims = pgTable("lp_token_claims", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  lpTokenId: varchar("lp_token_id").notNull().references(() => lpTokens.id),
  walletAddress: text("wallet_address").notNull().references(() => registrations.walletAddress),
  phoneNumber: text("phone_number").notNull(),
  transactionId: text("transaction_id").notNull(), // Hedera transaction ID
  claimedAt: timestamp("claimed_at").defaultNow().notNull(),
});

export const insertLpTokenClaimSchema = createInsertSchema(lpTokenClaims).pick({
  lpTokenId: true,
  walletAddress: true,
  phoneNumber: true,
  transactionId: true,
});

export type InsertLpTokenClaim = z.infer<typeof insertLpTokenClaimSchema>;
export type LpTokenClaim = typeof lpTokenClaims.$inferSelect;

export const creditScores = pgTable("credit_scores", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  sender: text("sender").notNull(),
  date: text("date").notNull(),
  time: text("time").notNull(),
  message: text("message").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertCreditScoreSchema = createInsertSchema(creditScores).pick({
  sender: true,
  date: true,
  time: true,
  message: true,
});

export type InsertCreditScore = z.infer<typeof insertCreditScoreSchema>;
export type CreditScore = typeof creditScores.$inferSelect;
