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

// MGA Direct Claims - New simplified system
export const mgaClaims = pgTable("mga_claims", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  paymentLogId: varchar("payment_log_id").notNull().references(() => paymentLogs.id),
  phoneNumber: text("phone_number").notNull(), // Phone that can claim
  mgaAmount: text("mga_amount").notNull(), // Amount of MGA tokens available to claim
  mgaTokenId: varchar("mga_token_id").notNull(), // MGA token ID
  status: text("status").notNull().default("pending"), // pending, claimed
  walletAddress: text("wallet_address").references(() => registrations.walletAddress), // Set when claimed
  transactionId: text("minted_transaction_id"), // Hedera transaction ID when claimed
  claimedAt: timestamp("claimed_at"), // When it was claimed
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

// Marketplace Tables
export const jobCategories = pgTable("job_categories", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull().unique(),
  description: text("description").notNull(),
  icon: text("icon").notNull(), // Lucide icon name
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertJobCategorySchema = createInsertSchema(jobCategories).pick({
  name: true,
  description: true,
  icon: true,
});

export type InsertJobCategory = z.infer<typeof insertJobCategorySchema>;
export type JobCategory = typeof jobCategories.$inferSelect;

export const userProfiles = pgTable("user_profiles", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  walletAddress: text("wallet_address").notNull().references(() => registrations.walletAddress),
  profileType: text("profile_type").notNull(), // "client", "freelancer", "both"
  displayName: text("display_name").notNull(),
  bio: text("bio"),
  avatar: text("avatar"), // URL to avatar image
  rating: numeric("rating", { precision: 3, scale: 2 }).default("0.00"), // 0.00 to 5.00
  completedJobs: integer("completed_jobs").default(0),
  totalEarnings: text("total_earnings").default("0"), // in USDC
  skills: text("skills").array(), // Array of skill tags
  languages: text("languages").array(), // Array of languages spoken
  isVerified: boolean("is_verified").default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertUserProfileSchema = createInsertSchema(userProfiles).pick({
  walletAddress: true,
  profileType: true,
  displayName: true,
  bio: true,
  avatar: true,
  skills: true,
  languages: true,
});

export type InsertUserProfile = z.infer<typeof insertUserProfileSchema>;
export type UserProfile = typeof userProfiles.$inferSelect;

export const jobs = pgTable("jobs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  clientWallet: text("client_wallet").notNull().references(() => registrations.walletAddress),
  categoryId: varchar("category_id").notNull().references(() => jobCategories.id),
  title: text("title").notNull(),
  description: text("description").notNull(),
  budget: text("budget").notNull(), // Budget in USDC
  isAuction: boolean("is_auction").default(false), // True for auction-style bidding
  auctionEndTime: timestamp("auction_end_time"), // For auction jobs
  location: text("location"), // Optional location for local services
  requiredSkills: text("required_skills").array(), // Array of required skills
  attachments: text("attachments").array(), // Array of attachment URLs
  status: text("status").notNull().default("open"), // open, in_progress, completed, cancelled, disputed
  selectedBidId: varchar("selected_bid_id"), // Reference to winning bid
  escrowContractId: varchar("escrow_contract_id"), // Reference to escrow contract
  deadline: timestamp("deadline"), // Expected completion date
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertJobSchema = createInsertSchema(jobs).pick({
  clientWallet: true,
  categoryId: true,
  title: true,
  description: true,
  budget: true,
  isAuction: true,
  auctionEndTime: true,
  location: true,
  requiredSkills: true,
  attachments: true,
  deadline: true,
});

export type InsertJob = z.infer<typeof insertJobSchema>;
export type Job = typeof jobs.$inferSelect;

export const bids = pgTable("bids", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  jobId: varchar("job_id").notNull().references(() => jobs.id),
  freelancerWallet: text("freelancer_wallet").notNull().references(() => registrations.walletAddress),
  proposedPrice: text("proposed_price").notNull(), // Proposed price in USDC
  message: text("message").notNull(), // Cover letter/proposal
  estimatedDuration: text("estimated_duration"), // How long to complete
  attachments: text("attachments").array(), // Portfolio/examples
  status: text("status").notNull().default("pending"), // pending, accepted, rejected, withdrawn
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertBidSchema = createInsertSchema(bids).pick({
  jobId: true,
  freelancerWallet: true,
  proposedPrice: true,
  message: true,
  estimatedDuration: true,
  attachments: true,
});

export type InsertBid = z.infer<typeof insertBidSchema>;
export type Bid = typeof bids.$inferSelect;

export const escrowContracts = pgTable("escrow_contracts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  jobId: varchar("job_id").notNull().references(() => jobs.id),
  clientWallet: text("client_wallet").notNull().references(() => registrations.walletAddress),
  freelancerWallet: text("freelancer_wallet").references(() => registrations.walletAddress),
  amount: text("amount").notNull(), // Amount in USDC
  contractAddress: text("contract_address"), // Hedera smart contract address
  transactionId: text("transaction_id"), // Hedera transaction ID for funding
  status: text("status").notNull().default("pending"), // pending, funded, released, disputed, cancelled
  freelancerDelivered: boolean("freelancer_delivered").default(false), // Work delivered by freelancer
  clientApproved: boolean("client_approved").default(false), // Work approved by client
  fundedAt: timestamp("funded_at"),
  releasedAt: timestamp("released_at"),
  disputeReason: text("dispute_reason"), // Reason for dispute if any
  arbitrator: text("arbitrator"), // Arbitrator wallet address if disputed
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertEscrowContractSchema = createInsertSchema(escrowContracts).pick({
  jobId: true,
  clientWallet: true,
  freelancerWallet: true,
  amount: true,
  contractAddress: true,
  transactionId: true,
});

export type InsertEscrowContract = z.infer<typeof insertEscrowContractSchema>;
export type EscrowContract = typeof escrowContracts.$inferSelect;
