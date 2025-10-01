import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, timestamp, numeric, boolean } from "drizzle-orm/pg-core";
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


// MGA Direct Claims - New simplified system
export const mgaClaims = pgTable("mga_claims", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  paymentLogId: varchar("payment_log_id").notNull().references(() => paymentLogs.id),
  phoneNumber: text("phone_number").notNull(), // Phone that can claim
  mgaAmount: text("mga_amount").notNull(), // Amount of MGA tokens available to claim
  mgaTokenId: varchar("mga_token_id").notNull(), // MGA token ID
  status: text("status").notNull().default("pending"), // pending, claimed
  transactionId: text("minted_transaction_id"), // Hedera transaction ID when claimed
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertMgaClaimSchema = createInsertSchema(mgaClaims).pick({
  paymentLogId: true,
  phoneNumber: true,
  mgaAmount: true,
  mgaTokenId: true,
  status: true,
});

export type InsertMgaClaim = z.infer<typeof insertMgaClaimSchema>;
export type MgaClaim = typeof mgaClaims.$inferSelect;

export const creditScores = pgTable("credit_scores", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  sender: text("sender").notNull(),
  date: text("date").notNull(),
  time: text("time").notNull(),
  message: text("message").notNull(),
  type: text("type"), // INCOMING, OUTGOING, MERCHANT, etc.
  amount: integer("amount").default(0), // Transaction amount
  // Classification fields
  category: text("category"), // P2P Incoming, P2P Outgoing, Bank to Wallet, etc.
  subcategory: text("subcategory"), // Transfer to Contact, International Transfer, etc.
  isFinancial: boolean("is_financial").default(false),
  creditScore: integer("credit_score").default(0),
  extractedData: text("extracted_data"), // JSON string of extracted data (amounts, contacts, etc.)
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertCreditScoreSchema = createInsertSchema(creditScores).pick({
  sender: true,
  date: true,
  time: true,
  message: true,
  type: true,
  amount: true,
  category: true,
  subcategory: true,
  isFinancial: true,
  creditScore: true,
  extractedData: true,
});

export type InsertCreditScore = z.infer<typeof insertCreditScoreSchema>;
export type CreditScore = typeof creditScores.$inferSelect;

// Withdrawal Requests - Track user token withdrawal requests
export const withdrawalRequests = pgTable("withdrawal_requests", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  walletAddress: text("wallet_address").notNull(), // User's wallet address
  phoneNumber: text("phone_number").notNull(), // User's phone number for mobile money
  mgaAmount: text("mga_amount").notNull(), // Amount of MGA tokens to withdraw
  transactionId: text("transaction_id"), // Hedera transaction ID of token transfer to treasury
  status: text("status").notNull().default("pending"), // pending, completed
  createdAt: timestamp("created_at").defaultNow().notNull(),
  completedAt: timestamp("completed_at"),
});

export const insertWithdrawalRequestSchema = createInsertSchema(withdrawalRequests).pick({
  walletAddress: true,
  phoneNumber: true,
  mgaAmount: true,
  transactionId: true,
  status: true,
});

export type InsertWithdrawalRequest = z.infer<typeof insertWithdrawalRequestSchema>;
export type WithdrawalRequest = typeof withdrawalRequests.$inferSelect;



