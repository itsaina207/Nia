import { type User, type InsertUser, type PaymentLog, type InsertPaymentLog, type TokenOperation, type InsertTokenOperation, type Registration, type InsertRegistration, type Admin, type InsertAdmin, type MgaClaim, type InsertMgaClaim, type CreditScore, type InsertCreditScore, type WithdrawalRequest, type InsertWithdrawalRequest, users, paymentLogs, tokenOperations, registrations, admins, mgaClaims, creditScores, withdrawalRequests } from "@shared/schema";
import { randomUUID } from "crypto";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { desc, eq, sql, and } from "drizzle-orm";

// modify the interface with any CRUD methods
// you might need

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  
  // Payment logs methods
  createPaymentLog(log: InsertPaymentLog): Promise<PaymentLog>;
  getPaymentLogs(): Promise<PaymentLog[]>;
  
  // Token operations methods
  createTokenOperation(operation: InsertTokenOperation): Promise<TokenOperation>;
  getTokenOperations(tokenId?: string): Promise<TokenOperation[]>;
  
  // Registration methods
  createRegistration(registration: InsertRegistration): Promise<Registration>;
  getRegistrationByWallet(walletAddress: string): Promise<Registration | undefined>;
  getRegistrations(): Promise<Registration[]>;
  updateRegistrationHederaAccount(walletAddress: string, hederaAccountId: string): Promise<Registration | undefined>;
  
  // Admin methods
  createAdmin(admin: InsertAdmin): Promise<Admin>;
  getAdminByEmail(email: string): Promise<Admin | undefined>;
  getAdmins(): Promise<Admin[]>;
  
  // MGA Claims methods
  createMgaClaim(claim: InsertMgaClaim): Promise<MgaClaim>;
  getMgaClaimsByPhone(phoneNumber: string): Promise<MgaClaim[]>;
  getMgaClaims(): Promise<MgaClaim[]>;
  updateMgaClaimStatus(id: string, walletAddress: string, transactionId: string): Promise<MgaClaim | undefined>;
  getMgaClaimsByWallet(walletAddress: string): Promise<MgaClaim[]>;
  
  // Credit Score methods
  createCreditScore(creditScore: InsertCreditScore): Promise<CreditScore>;
  getCreditScores(): Promise<CreditScore[]>;
  getCreditScoresBySender(sender: string): Promise<CreditScore[]>;
  
  // Withdrawal Request methods
  createWithdrawalRequest(request: InsertWithdrawalRequest): Promise<WithdrawalRequest>;
  getWithdrawalRequests(): Promise<WithdrawalRequest[]>;
  updateWithdrawalRequestStatus(id: string): Promise<WithdrawalRequest | undefined>;
}

export class MemStorage implements IStorage {
  private users: Map<string, User>;
  private paymentLogs: Map<string, PaymentLog>;
  private tokenOperations: Map<string, TokenOperation>;
  private registrations: Map<string, Registration>;
  private admins: Map<string, Admin>;
  private mgaClaims: Map<string, MgaClaim>;
  private creditScores: Map<string, CreditScore>;

  constructor() {
    this.users = new Map();
    this.paymentLogs = new Map();
    this.tokenOperations = new Map();
    this.registrations = new Map();
    this.admins = new Map();
    this.mgaClaims = new Map();
    this.creditScores = new Map();
  }

  async getUser(id: string): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.username === username,
    );
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = randomUUID();
    const user: User = { ...insertUser, id };
    this.users.set(id, user);
    return user;
  }

  async createPaymentLog(insertLog: InsertPaymentLog): Promise<PaymentLog> {
    const id = randomUUID();
    const log: PaymentLog = { 
      ...insertLog, 
      id, 
      createdAt: new Date() 
    };
    this.paymentLogs.set(id, log);
    return log;
  }

  async getPaymentLogs(): Promise<PaymentLog[]> {
    return Array.from(this.paymentLogs.values()).sort(
      (a, b) => b.createdAt.getTime() - a.createdAt.getTime()
    );
  }

  async createTokenOperation(insertOperation: InsertTokenOperation): Promise<TokenOperation> {
    const id = randomUUID();
    const operation: TokenOperation = { 
      ...insertOperation,
      supplyBefore: insertOperation.supplyBefore ?? null,
      supplyAfter: insertOperation.supplyAfter ?? null,
      id, 
      createdAt: new Date() 
    };
    this.tokenOperations.set(id, operation);
    return operation;
  }

  async getTokenOperations(tokenId?: string): Promise<TokenOperation[]> {
    const operations = Array.from(this.tokenOperations.values());
    const filtered = tokenId ? operations.filter(op => op.tokenId === tokenId) : operations;
    return filtered.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async createRegistration(insertRegistration: InsertRegistration): Promise<Registration> {
    const id = randomUUID();
    const registration: Registration = { 
      ...insertRegistration,
      hederaAccountId: insertRegistration.hederaAccountId ?? null,
      id, 
      createdAt: new Date() 
    };
    this.registrations.set(id, registration);
    return registration;
  }

  async getRegistrationByWallet(walletAddress: string): Promise<Registration | undefined> {
    return Array.from(this.registrations.values()).find(
      (registration) => registration.walletAddress === walletAddress,
    );
  }

  async getRegistrations(): Promise<Registration[]> {
    return Array.from(this.registrations.values()).sort(
      (a, b) => b.createdAt.getTime() - a.createdAt.getTime()
    );
  }

  async updateRegistrationHederaAccount(walletAddress: string, hederaAccountId: string): Promise<Registration | undefined> {
    const existingRegistration = await this.getRegistrationByWallet(walletAddress);
    if (existingRegistration) {
      existingRegistration.hederaAccountId = hederaAccountId;
      this.registrations.set(existingRegistration.id, existingRegistration);
      return existingRegistration;
    }
    return undefined;
  }

  async createAdmin(insertAdmin: InsertAdmin): Promise<Admin> {
    const id = randomUUID();
    const admin: Admin = { 
      ...insertAdmin, 
      id, 
      createdAt: new Date() 
    };
    this.admins.set(id, admin);
    return admin;
  }

  async getAdminByEmail(email: string): Promise<Admin | undefined> {
    return Array.from(this.admins.values()).find(
      (admin) => admin.email === email,
    );
  }

  async getAdmins(): Promise<Admin[]> {
    return Array.from(this.admins.values()).sort(
      (a, b) => b.createdAt.getTime() - a.createdAt.getTime()
    );
  }


  // MGA Claims methods
  async createMgaClaim(insertClaim: InsertMgaClaim): Promise<MgaClaim> {
    const id = randomUUID();
    const claim: MgaClaim = { 
      ...insertClaim,
      id,
      status: insertClaim.status ?? "pending",
      transactionId: null,
      createdAt: new Date() 
    };
    this.mgaClaims.set(id, claim);
    return claim;
  }

  async getMgaClaimsByPhone(phoneNumber: string): Promise<MgaClaim[]> {
    return Array.from(this.mgaClaims.values()).filter(
      (claim) => claim.phoneNumber === phoneNumber
    ).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async getMgaClaims(): Promise<MgaClaim[]> {
    return Array.from(this.mgaClaims.values()).sort(
      (a, b) => b.createdAt.getTime() - a.createdAt.getTime()
    );
  }

  async updateMgaClaimStatus(id: string, walletAddress: string, transactionId: string): Promise<MgaClaim | undefined> {
    const claim = this.mgaClaims.get(id);
    if (claim) {
      claim.status = "claimed";
      claim.transactionId = transactionId;
      this.mgaClaims.set(id, claim);
      return claim;
    }
    return undefined;
  }

  async getMgaClaimsByWallet(walletAddress: string): Promise<MgaClaim[]> {
    // Since mga_claims doesn't have walletAddress column anymore,
    // we need to find claims through the registration phone number
    const registration = Array.from(this.registrations.values()).find(
      (reg) => reg.walletAddress === walletAddress
    );
    
    if (!registration) {
      return [];
    }
    
    return Array.from(this.mgaClaims.values()).filter(
      (claim) => claim.phoneNumber === registration.phoneNumber
    ).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async createCreditScore(insertCreditScore: InsertCreditScore): Promise<CreditScore> {
    const id = randomUUID();
    const now = new Date();
    const creditScore: CreditScore = { 
      ...insertCreditScore,
      // Convert undefined to null for optional fields
      category: insertCreditScore.category ?? null,
      subcategory: insertCreditScore.subcategory ?? null,
      isFinancial: insertCreditScore.isFinancial ?? false,
      creditScore: insertCreditScore.creditScore ?? 0,
      extractedData: insertCreditScore.extractedData ?? null,
      id, 
      createdAt: now
    };
    this.creditScores.set(id, creditScore);
    // Return with serialized date to match DbStorage behavior
    return {
      ...creditScore,
      createdAt: now
    };
  }

  async getCreditScores(): Promise<CreditScore[]> {
    return Array.from(this.creditScores.values())
      .sort((a, b) => {
        const aTime = a.createdAt instanceof Date ? a.createdAt.getTime() : new Date(a.createdAt).getTime();
        const bTime = b.createdAt instanceof Date ? b.createdAt.getTime() : new Date(b.createdAt).getTime();
        return bTime - aTime;
      })
      .map(cs => ({
        ...cs,
        createdAt: cs.createdAt instanceof Date ? cs.createdAt : new Date(cs.createdAt)
      }));
  }

  async getCreditScoresBySender(sender: string): Promise<CreditScore[]> {
    return Array.from(this.creditScores.values())
      .filter((creditScore) => creditScore.sender === sender)
      .sort((a, b) => {
        const aTime = a.createdAt instanceof Date ? a.createdAt.getTime() : new Date(a.createdAt).getTime();
        const bTime = b.createdAt instanceof Date ? b.createdAt.getTime() : new Date(b.createdAt).getTime();
        return bTime - aTime;
      })
      .map(cs => ({
        ...cs,
        createdAt: cs.createdAt instanceof Date ? cs.createdAt : new Date(cs.createdAt)
      }));
  }



















}

// Database storage implementation
class DbStorage implements IStorage {
  private db;

  constructor() {
    const sql = neon(process.env.DATABASE_URL!);
    this.db = drizzle(sql);
  }

  async getUser(id: string): Promise<User | undefined> {
    const result = await this.db.select().from(users).where(eq(users.id, id)).limit(1);
    return result[0];
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const result = await this.db.select().from(users).where(eq(users.username, username)).limit(1);
    return result[0];
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const result = await this.db.insert(users).values(insertUser).returning();
    return result[0];
  }

  async createPaymentLog(insertLog: InsertPaymentLog): Promise<PaymentLog> {
    const result = await this.db.insert(paymentLogs).values(insertLog).returning();
    return result[0];
  }

  async getPaymentLogs(): Promise<PaymentLog[]> {
    return await this.db.select().from(paymentLogs).orderBy(desc(paymentLogs.createdAt));
  }

  async createTokenOperation(insertOperation: InsertTokenOperation): Promise<TokenOperation> {
    const result = await this.db.insert(tokenOperations).values(insertOperation).returning();
    return result[0];
  }

  async getTokenOperations(tokenId?: string): Promise<TokenOperation[]> {
    if (tokenId) {
      return await this.db.select().from(tokenOperations)
        .where(eq(tokenOperations.tokenId, tokenId))
        .orderBy(desc(tokenOperations.createdAt));
    } else {
      return await this.db.select().from(tokenOperations)
        .orderBy(desc(tokenOperations.createdAt));
    }
  }

  async createRegistration(insertRegistration: InsertRegistration): Promise<Registration> {
    const result = await this.db.insert(registrations).values(insertRegistration).returning();
    return result[0];
  }

  async getRegistrationByWallet(walletAddress: string): Promise<Registration | undefined> {
    const result = await this.db.select().from(registrations)
      .where(eq(registrations.walletAddress, walletAddress))
      .limit(1);
    return result[0];
  }

  async getRegistrations(): Promise<Registration[]> {
    return await this.db.select().from(registrations)
      .orderBy(desc(registrations.createdAt));
  }

  async updateRegistrationHederaAccount(walletAddress: string, hederaAccountId: string): Promise<Registration | undefined> {
    const result = await this.db.update(registrations)
      .set({ hederaAccountId })
      .where(eq(registrations.walletAddress, walletAddress))
      .returning();
    return result[0];
  }

  async createAdmin(insertAdmin: InsertAdmin): Promise<Admin> {
    const result = await this.db.insert(admins).values(insertAdmin).returning();
    return result[0];
  }

  async getAdminByEmail(email: string): Promise<Admin | undefined> {
    const result = await this.db.select().from(admins)
      .where(eq(admins.email, email))
      .limit(1);
    return result[0];
  }

  async getAdmins(): Promise<Admin[]> {
    return await this.db.select().from(admins)
      .orderBy(desc(admins.createdAt));
  }


  // MGA Claims methods
  async createMgaClaim(insertClaim: InsertMgaClaim): Promise<MgaClaim> {
    const result = await this.db.insert(mgaClaims).values(insertClaim).returning();
    return result[0];
  }

  async getMgaClaimsByPhone(phoneNumber: string): Promise<MgaClaim[]> {
    return await this.db.select().from(mgaClaims)
      .where(eq(mgaClaims.phoneNumber, phoneNumber))
      .orderBy(desc(mgaClaims.createdAt));
  }

  async getMgaClaims(): Promise<MgaClaim[]> {
    return await this.db.select().from(mgaClaims)
      .orderBy(desc(mgaClaims.createdAt));
  }

  async updateMgaClaimStatus(id: string, walletAddress: string, transactionId: string): Promise<MgaClaim | undefined> {
    const result = await this.db.update(mgaClaims)
      .set({ 
        status: "claimed",
        transactionId
      })
      .where(eq(mgaClaims.id, id))
      .returning();
    return result[0];
  }

  async getMgaClaimsByWallet(walletAddress: string): Promise<MgaClaim[]> {
    // Since mga_claims doesn't have walletAddress column anymore,
    // we need to find claims through the registration phone number
    const registration = await this.db.select().from(registrations)
      .where(eq(registrations.walletAddress, walletAddress))
      .limit(1);
    
    if (!registration[0]) {
      return [];
    }
    
    return await this.db.select().from(mgaClaims)
      .where(eq(mgaClaims.phoneNumber, registration[0].phoneNumber))
      .orderBy(desc(mgaClaims.createdAt));
  }

  async createCreditScore(insertCreditScore: InsertCreditScore): Promise<CreditScore> {
    const result = await this.db.insert(creditScores).values(insertCreditScore).returning();
    return result[0];
  }

  async getCreditScores(): Promise<CreditScore[]> {
    return await this.db.select().from(creditScores)
      .orderBy(desc(creditScores.createdAt));
  }

  async getCreditScoresBySender(sender: string): Promise<CreditScore[]> {
    return await this.db.select().from(creditScores)
      .where(eq(creditScores.sender, sender))
      .orderBy(desc(creditScores.createdAt));
  }

  async createWithdrawalRequest(insertRequest: InsertWithdrawalRequest): Promise<WithdrawalRequest> {
    const result = await this.db.insert(withdrawalRequests).values(insertRequest).returning();
    return result[0];
  }

  async getWithdrawalRequests(): Promise<WithdrawalRequest[]> {
    return await this.db.select().from(withdrawalRequests)
      .orderBy(desc(withdrawalRequests.createdAt));
  }

  async updateWithdrawalRequestStatus(id: string): Promise<WithdrawalRequest | undefined> {
    const result = await this.db.update(withdrawalRequests)
      .set({ 
        status: "completed",
        completedAt: new Date()
      })
      .where(eq(withdrawalRequests.id, id))
      .returning();
    return result[0];
  }



















}

// Use database storage instead of memory storage
export const storage = new DbStorage();
