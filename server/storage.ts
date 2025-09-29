import { type User, type InsertUser, type PaymentLog, type InsertPaymentLog, type TokenOperation, type InsertTokenOperation, type Registration, type InsertRegistration, type Admin, type InsertAdmin, type LpToken, type InsertLpToken, type LpTokenClaim, type InsertLpTokenClaim, type MgaClaim, type InsertMgaClaim, type CreditScore, type InsertCreditScore, type JobCategory, type InsertJobCategory, type UserProfile, type InsertUserProfile, type Job, type InsertJob, type Bid, type InsertBid, type EscrowContract, type InsertEscrowContract, users, paymentLogs, tokenOperations, registrations, admins, lpTokens, lpTokenClaims, mgaClaims, creditScores, jobCategories, userProfiles, jobs, bids, escrowContracts } from "@shared/schema";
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
  
  // LP Token methods
  createLpToken(lpToken: InsertLpToken): Promise<LpToken>;
  getLpTokensByPhone(phoneNumber: string): Promise<LpToken[]>;
  getLpTokensWithClaims(phoneNumber: string): Promise<(LpToken & { claim?: LpTokenClaim })[]>;
  getLpTokens(): Promise<LpToken[]>;
  updateLpTokenStatus(id: string, status: string): Promise<void>;
  
  // LP Token Claims methods
  createLpTokenClaim(claim: InsertLpTokenClaim): Promise<LpTokenClaim>;
  getLpTokenClaims(): Promise<LpTokenClaim[]>;
  getLpTokenClaimsByWallet(walletAddress: string): Promise<(LpTokenClaim & { lpToken?: LpToken })[]>;
  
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
  
  // Marketplace methods - Job Categories
  createJobCategory(category: InsertJobCategory): Promise<JobCategory>;
  getJobCategories(): Promise<JobCategory[]>;
  getJobCategoryById(id: string): Promise<JobCategory | undefined>;
  
  // Marketplace methods - User Profiles
  createUserProfile(profile: InsertUserProfile): Promise<UserProfile>;
  getUserProfileByWallet(walletAddress: string): Promise<UserProfile | undefined>;
  getUserProfiles(): Promise<UserProfile[]>;
  updateUserProfile(walletAddress: string, updates: Partial<UserProfile>): Promise<UserProfile | undefined>;
  
  // Marketplace methods - Jobs
  createJob(job: InsertJob): Promise<Job>;
  getJobs(categoryId?: string, status?: string): Promise<Job[]>;
  getJobById(id: string): Promise<Job | undefined>;
  getJobsByClient(clientWallet: string): Promise<Job[]>;
  updateJobStatus(id: string, status: string, selectedBidId?: string, escrowContractId?: string): Promise<Job | undefined>;
  
  // Marketplace methods - Bids
  createBid(bid: InsertBid): Promise<Bid>;
  getBidsByJob(jobId: string): Promise<Bid[]>;
  getBidsByFreelancer(freelancerWallet: string): Promise<Bid[]>;
  getBidById(id: string): Promise<Bid | undefined>;
  updateBidStatus(id: string, status: string): Promise<Bid | undefined>;
  
  // Marketplace methods - Escrow Contracts
  createEscrowContract(contract: InsertEscrowContract): Promise<EscrowContract>;
  getEscrowContractByJob(jobId: string): Promise<EscrowContract | undefined>;
  getEscrowContractsByWallet(walletAddress: string): Promise<EscrowContract[]>;
  updateEscrowStatus(id: string, status: string, data?: Partial<EscrowContract>): Promise<EscrowContract | undefined>;
}

export class MemStorage implements IStorage {
  private users: Map<string, User>;
  private paymentLogs: Map<string, PaymentLog>;
  private tokenOperations: Map<string, TokenOperation>;
  private registrations: Map<string, Registration>;
  private admins: Map<string, Admin>;
  private lpTokens: Map<string, LpToken>;
  private lpTokenClaims: Map<string, LpTokenClaim>;
  private mgaClaims: Map<string, MgaClaim>;
  private creditScores: Map<string, CreditScore>;
  private jobCategories: Map<string, JobCategory>;
  private userProfiles: Map<string, UserProfile>;
  private jobs: Map<string, Job>;
  private bids: Map<string, Bid>;
  private escrowContracts: Map<string, EscrowContract>;

  constructor() {
    this.users = new Map();
    this.paymentLogs = new Map();
    this.tokenOperations = new Map();
    this.registrations = new Map();
    this.admins = new Map();
    this.lpTokens = new Map();
    this.lpTokenClaims = new Map();
    this.mgaClaims = new Map();
    this.creditScores = new Map();
    this.jobCategories = new Map();
    this.userProfiles = new Map();
    this.jobs = new Map();
    this.bids = new Map();
    this.escrowContracts = new Map();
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

  async createLpToken(insertLpToken: InsertLpToken): Promise<LpToken> {
    const id = randomUUID();
    const lpToken: LpToken = { 
      ...insertLpToken,
      status: insertLpToken.status ?? "pending",
      baseTokenId: insertLpToken.baseTokenId ?? "0.0.6887879",
      id, 
      createdAt: new Date() 
    };
    this.lpTokens.set(id, lpToken);
    return lpToken;
  }

  async getLpTokensByPhone(phoneNumber: string): Promise<LpToken[]> {
    return Array.from(this.lpTokens.values()).filter(
      (lpToken) => lpToken.phoneNumber === phoneNumber
    ).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async getLpTokensWithClaims(phoneNumber: string): Promise<(LpToken & { claim?: LpTokenClaim })[]> {
    const lpTokensByPhone = Array.from(this.lpTokens.values()).filter(
      (lpToken) => lpToken.phoneNumber === phoneNumber
    ).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    
    // For each LP token, find its associated claim (if any)
    return lpTokensByPhone.map(lpToken => {
      const claim = Array.from(this.lpTokenClaims.values()).find(
        claim => claim.lpTokenId === lpToken.id
      );
      return { ...lpToken, claim };
    });
  }

  async getLpTokens(): Promise<LpToken[]> {
    return Array.from(this.lpTokens.values()).sort(
      (a, b) => b.createdAt.getTime() - a.createdAt.getTime()
    );
  }

  async updateLpTokenStatus(id: string, status: string): Promise<void> {
    const lpToken = this.lpTokens.get(id);
    if (lpToken) {
      lpToken.status = status;
      this.lpTokens.set(id, lpToken);
    }
  }

  async createLpTokenClaim(insertClaim: InsertLpTokenClaim): Promise<LpTokenClaim> {
    const id = randomUUID();
    const claim: LpTokenClaim = { 
      ...insertClaim, 
      id, 
      claimedAt: new Date() 
    };
    this.lpTokenClaims.set(id, claim);
    return claim;
  }

  async getLpTokenClaims(): Promise<LpTokenClaim[]> {
    return Array.from(this.lpTokenClaims.values()).sort(
      (a, b) => b.claimedAt.getTime() - a.claimedAt.getTime()
    );
  }

  async getLpTokenClaimsByWallet(walletAddress: string): Promise<(LpTokenClaim & { lpToken?: LpToken })[]> {
    const claimsByWallet = Array.from(this.lpTokenClaims.values()).filter(
      (claim) => claim.walletAddress === walletAddress
    ).sort((a, b) => b.claimedAt.getTime() - a.claimedAt.getTime());
    
    // For each claim, find its associated LP token
    return claimsByWallet.map(claim => {
      const lpToken = this.lpTokens.get(claim.lpTokenId);
      return { ...claim, lpToken };
    });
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

  // Marketplace - Job Categories
  async createJobCategory(insertCategory: InsertJobCategory): Promise<JobCategory> {
    const id = randomUUID();
    const category: JobCategory = { ...insertCategory, id, createdAt: new Date() };
    this.jobCategories.set(id, category);
    return category;
  }

  async getJobCategories(): Promise<JobCategory[]> {
    return Array.from(this.jobCategories.values()).sort((a, b) => a.name.localeCompare(b.name));
  }

  async getJobCategoryById(id: string): Promise<JobCategory | undefined> {
    return this.jobCategories.get(id);
  }

  // Marketplace - User Profiles
  async createUserProfile(insertProfile: InsertUserProfile): Promise<UserProfile> {
    const id = randomUUID();
    const profile: UserProfile = { 
      ...insertProfile, 
      id, 
      bio: insertProfile.bio || null,
      avatar: insertProfile.avatar || null,
      rating: "0.00",
      completedJobs: 0,
      totalEarnings: "0",
      isVerified: false,
      skills: insertProfile.skills || null,
      languages: insertProfile.languages || null,
      createdAt: new Date() 
    };
    this.userProfiles.set(id, profile);
    return profile;
  }

  async getUserProfileByWallet(walletAddress: string): Promise<UserProfile | undefined> {
    return Array.from(this.userProfiles.values()).find(p => p.walletAddress === walletAddress);
  }

  async getUserProfiles(): Promise<UserProfile[]> {
    return Array.from(this.userProfiles.values()).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async updateUserProfile(walletAddress: string, updates: Partial<UserProfile>): Promise<UserProfile | undefined> {
    const profile = await this.getUserProfileByWallet(walletAddress);
    if (!profile) return undefined;
    
    const updatedProfile = { ...profile, ...updates };
    this.userProfiles.set(profile.id, updatedProfile);
    return updatedProfile;
  }

  // Marketplace - Jobs
  async createJob(insertJob: InsertJob): Promise<Job> {
    const id = randomUUID();
    const job: Job = { 
      ...insertJob, 
      id, 
      status: "open",
      selectedBidId: null,
      escrowContractId: null,
      isAuction: insertJob.isAuction || null,
      auctionEndTime: insertJob.auctionEndTime || null,
      location: insertJob.location || null,
      deadline: insertJob.deadline || null,
      requiredSkills: insertJob.requiredSkills || null,
      attachments: insertJob.attachments || null,
      createdAt: new Date(),
      updatedAt: new Date()
    };
    this.jobs.set(id, job);
    return job;
  }

  async getJobs(categoryId?: string, status?: string): Promise<Job[]> {
    let jobs = Array.from(this.jobs.values());
    
    if (categoryId) {
      jobs = jobs.filter(job => job.categoryId === categoryId);
    }
    
    if (status) {
      jobs = jobs.filter(job => job.status === status);
    }
    
    return jobs.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async getJobById(id: string): Promise<Job | undefined> {
    return this.jobs.get(id);
  }

  async getJobsByClient(clientWallet: string): Promise<Job[]> {
    return Array.from(this.jobs.values())
      .filter(job => job.clientWallet === clientWallet)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async updateJobStatus(id: string, status: string, selectedBidId?: string): Promise<Job | undefined> {
    const job = this.jobs.get(id);
    if (!job) return undefined;
    
    const updatedJob = { 
      ...job, 
      status, 
      selectedBidId: selectedBidId || job.selectedBidId,
      updatedAt: new Date() 
    };
    this.jobs.set(id, updatedJob);
    return updatedJob;
  }

  // Marketplace - Bids
  async createBid(insertBid: InsertBid): Promise<Bid> {
    const id = randomUUID();
    const bid: Bid = { 
      ...insertBid, 
      id, 
      status: "pending",
      estimatedDuration: insertBid.estimatedDuration || null,
      attachments: insertBid.attachments || null,
      createdAt: new Date(),
      updatedAt: new Date()
    };
    this.bids.set(id, bid);
    return bid;
  }

  async getBidsByJob(jobId: string): Promise<Bid[]> {
    return Array.from(this.bids.values())
      .filter(bid => bid.jobId === jobId)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  }

  async getBidsByFreelancer(freelancerWallet: string): Promise<Bid[]> {
    return Array.from(this.bids.values())
      .filter(bid => bid.freelancerWallet === freelancerWallet)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async getBidById(id: string): Promise<Bid | undefined> {
    return this.bids.get(id);
  }

  async updateBidStatus(id: string, status: string): Promise<Bid | undefined> {
    const bid = this.bids.get(id);
    if (!bid) return undefined;
    
    const updatedBid = { ...bid, status, updatedAt: new Date() };
    this.bids.set(id, updatedBid);
    return updatedBid;
  }

  // Marketplace - Escrow Contracts
  async createEscrowContract(insertContract: InsertEscrowContract): Promise<EscrowContract> {
    const id = randomUUID();
    const contract: EscrowContract = { 
      ...insertContract, 
      id, 
      freelancerWallet: insertContract.freelancerWallet || null,
      status: "pending",
      contractAddress: insertContract.contractAddress || null,
      transactionId: insertContract.transactionId || null,
      freelancerDelivered: false,
      clientApproved: false,
      fundedAt: null,
      releasedAt: null,
      disputeReason: null,
      arbitrator: null,
      createdAt: new Date(),
      updatedAt: new Date()
    };
    this.escrowContracts.set(id, contract);
    return contract;
  }

  async getEscrowContractByJob(jobId: string): Promise<EscrowContract | undefined> {
    return Array.from(this.escrowContracts.values()).find(contract => contract.jobId === jobId);
  }

  async getEscrowContractsByWallet(walletAddress: string): Promise<EscrowContract[]> {
    return Array.from(this.escrowContracts.values())
      .filter(contract => contract.clientWallet === walletAddress || contract.freelancerWallet === walletAddress)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async updateEscrowStatus(id: string, status: string, data?: Partial<EscrowContract>): Promise<EscrowContract | undefined> {
    const contract = this.escrowContracts.get(id);
    if (!contract) return undefined;
    
    const updatedContract = { 
      ...contract, 
      ...data,
      status, 
      updatedAt: new Date() 
    };
    this.escrowContracts.set(id, updatedContract);
    return updatedContract;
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

  async createLpToken(insertLpToken: InsertLpToken): Promise<LpToken> {
    const result = await this.db.insert(lpTokens).values(insertLpToken).returning();
    return result[0];
  }

  async getLpTokensByPhone(phoneNumber: string): Promise<LpToken[]> {
    return await this.db.select().from(lpTokens)
      .where(eq(lpTokens.phoneNumber, phoneNumber))
      .orderBy(desc(lpTokens.createdAt));
  }

  async getLpTokensWithClaims(phoneNumber: string): Promise<(LpToken & { claim?: LpTokenClaim })[]> {
    // Get LP tokens with left join on claims to include claim data
    const result = await this.db.select({
      // LP Token fields
      id: lpTokens.id,
      paymentLogId: lpTokens.paymentLogId,
      tokenId: lpTokens.tokenId,
      baseTokenId: lpTokens.baseTokenId,
      amount: lpTokens.amount,
      phoneNumber: lpTokens.phoneNumber,
      status: lpTokens.status,
      createdAt: lpTokens.createdAt,
      // Claim fields (nullable)
      claimId: lpTokenClaims.id,
      claimWalletAddress: lpTokenClaims.walletAddress,
      claimPhoneNumber: lpTokenClaims.phoneNumber,
      claimTransactionId: lpTokenClaims.transactionId,
      claimedAt: lpTokenClaims.claimedAt
    })
    .from(lpTokens)
    .leftJoin(lpTokenClaims, eq(lpTokens.id, lpTokenClaims.lpTokenId))
    .where(eq(lpTokens.phoneNumber, phoneNumber))
    .orderBy(desc(lpTokens.createdAt));
    
    // Transform the result to include claim as an optional property
    return result.map(row => ({
      id: row.id,
      paymentLogId: row.paymentLogId,
      tokenId: row.tokenId,
      baseTokenId: row.baseTokenId,
      amount: row.amount,
      phoneNumber: row.phoneNumber,
      status: row.status,
      createdAt: row.createdAt,
      claim: row.claimId ? {
        id: row.claimId,
        lpTokenId: row.id,
        walletAddress: row.claimWalletAddress!,
        phoneNumber: row.claimPhoneNumber!,
        transactionId: row.claimTransactionId!,
        claimedAt: row.claimedAt!
      } : undefined
    }));
  }

  async getLpTokens(): Promise<LpToken[]> {
    return await this.db.select().from(lpTokens)
      .orderBy(desc(lpTokens.createdAt));
  }

  async updateLpTokenStatus(id: string, status: string): Promise<void> {
    await this.db.update(lpTokens)
      .set({ status })
      .where(eq(lpTokens.id, id));
  }

  async createLpTokenClaim(insertClaim: InsertLpTokenClaim): Promise<LpTokenClaim> {
    const result = await this.db.insert(lpTokenClaims).values(insertClaim).returning();
    return result[0];
  }

  async getLpTokenClaims(): Promise<LpTokenClaim[]> {
    return await this.db.select().from(lpTokenClaims)
      .orderBy(desc(lpTokenClaims.claimedAt));
  }

  async getLpTokenClaimsByWallet(walletAddress: string): Promise<(LpTokenClaim & { lpToken?: LpToken })[]> {
    const claims = await this.db.select().from(lpTokenClaims)
      .where(eq(lpTokenClaims.walletAddress, walletAddress))
      .orderBy(desc(lpTokenClaims.claimedAt));
    
    // For each claim, fetch its associated LP token
    const claimsWithTokens = await Promise.all(
      claims.map(async (claim) => {
        const lpTokenResult = await this.db.select().from(lpTokens)
          .where(eq(lpTokens.id, claim.lpTokenId))
          .limit(1);
        
        return {
          ...claim,
          lpToken: lpTokenResult[0] || undefined
        };
      })
    );
    
    return claimsWithTokens;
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

  // Marketplace - Job Categories
  async createJobCategory(insertCategory: InsertJobCategory): Promise<JobCategory> {
    const result = await this.db.insert(jobCategories).values(insertCategory).returning();
    return result[0];
  }

  async getJobCategories(): Promise<JobCategory[]> {
    return await this.db.select().from(jobCategories)
      .orderBy(jobCategories.name);
  }

  async getJobCategoryById(id: string): Promise<JobCategory | undefined> {
    const result = await this.db.select().from(jobCategories)
      .where(eq(jobCategories.id, id))
      .limit(1);
    return result[0];
  }

  // Marketplace - User Profiles
  async createUserProfile(insertProfile: InsertUserProfile): Promise<UserProfile> {
    const result = await this.db.insert(userProfiles).values(insertProfile).returning();
    return result[0];
  }

  async getUserProfileByWallet(walletAddress: string): Promise<UserProfile | undefined> {
    const result = await this.db.select().from(userProfiles)
      .where(eq(userProfiles.walletAddress, walletAddress))
      .limit(1);
    return result[0];
  }

  async getUserProfiles(): Promise<UserProfile[]> {
    return await this.db.select().from(userProfiles)
      .orderBy(desc(userProfiles.createdAt));
  }

  async updateUserProfile(walletAddress: string, updates: Partial<UserProfile>): Promise<UserProfile | undefined> {
    const result = await this.db.update(userProfiles)
      .set(updates)
      .where(eq(userProfiles.walletAddress, walletAddress))
      .returning();
    return result[0];
  }

  // Marketplace - Jobs
  async createJob(insertJob: InsertJob): Promise<Job> {
    const result = await this.db.insert(jobs).values(insertJob).returning();
    return result[0];
  }

  async getJobs(categoryId?: string, status?: string): Promise<Job[]> {
    const conditions = [];
    
    if (categoryId) {
      conditions.push(eq(jobs.categoryId, categoryId));
    }
    
    if (status) {
      conditions.push(eq(jobs.status, status));
    }
    
    const query = this.db.select({
      id: jobs.id,
      title: jobs.title,
      description: jobs.description,
      categoryId: jobs.categoryId,
      budget: jobs.budget,
      isAuction: jobs.isAuction,
      auctionEndTime: jobs.auctionEndTime,
      location: jobs.location,
      requiredSkills: jobs.requiredSkills,
      attachments: jobs.attachments,
      selectedBidId: jobs.selectedBidId,
      deadline: jobs.deadline,
      clientWallet: jobs.clientWallet,
      status: jobs.status,
      createdAt: jobs.createdAt,
      updatedAt: jobs.updatedAt,
      escrowContractId: jobs.escrowContractId,
      escrowContract: {
        id: escrowContracts.id,
        transactionId: escrowContracts.transactionId,
        status: escrowContracts.status,
        amount: escrowContracts.amount,
        fundedAt: escrowContracts.fundedAt,
        releasedAt: escrowContracts.releasedAt,
        freelancerDelivered: escrowContracts.freelancerDelivered,
        clientApproved: escrowContracts.clientApproved,
        freelancerWallet: escrowContracts.freelancerWallet
      }
    })
    .from(jobs)
    .leftJoin(escrowContracts, eq(jobs.escrowContractId, escrowContracts.id));
    
    if (conditions.length > 0) {
      return await query
        .where(and(...conditions))
        .orderBy(desc(jobs.createdAt));
    }
    
    return await query
      .orderBy(desc(jobs.createdAt));
  }

  async getJobById(id: string): Promise<Job | undefined> {
    const result = await this.db.select().from(jobs)
      .where(eq(jobs.id, id))
      .limit(1);
    return result[0];
  }

  async getJobsByClient(clientWallet: string): Promise<Job[]> {
    return await this.db.select().from(jobs)
      .where(eq(jobs.clientWallet, clientWallet))
      .orderBy(desc(jobs.createdAt));
  }

  async updateJobStatus(id: string, status: string, selectedBidId?: string, escrowContractId?: string): Promise<Job | undefined> {
    const updates: any = { status, updatedAt: new Date() };
    if (selectedBidId) {
      updates.selectedBidId = selectedBidId;
    }
    if (escrowContractId) {
      updates.escrowContractId = escrowContractId;
    }
    
    const result = await this.db.update(jobs)
      .set(updates)
      .where(eq(jobs.id, id))
      .returning();
    return result[0];
  }

  // Marketplace - Bids
  async createBid(insertBid: InsertBid): Promise<Bid> {
    const result = await this.db.insert(bids).values(insertBid).returning();
    return result[0];
  }

  async getBidsByJob(jobId: string): Promise<Bid[]> {
    return await this.db.select().from(bids)
      .where(eq(bids.jobId, jobId))
      .orderBy(bids.createdAt);
  }

  async getBidsByFreelancer(freelancerWallet: string): Promise<Bid[]> {
    return await this.db.select().from(bids)
      .where(eq(bids.freelancerWallet, freelancerWallet))
      .orderBy(desc(bids.createdAt));
  }

  async getBidById(id: string): Promise<Bid | undefined> {
    const result = await this.db.select().from(bids)
      .where(eq(bids.id, id))
      .limit(1);
    return result[0];
  }

  async updateBidStatus(id: string, status: string): Promise<Bid | undefined> {
    const result = await this.db.update(bids)
      .set({ status, updatedAt: new Date() })
      .where(eq(bids.id, id))
      .returning();
    return result[0];
  }

  // Marketplace - Escrow Contracts
  async createEscrowContract(insertContract: InsertEscrowContract): Promise<EscrowContract> {
    const result = await this.db.insert(escrowContracts).values(insertContract).returning();
    return result[0];
  }

  async getEscrowContractByJob(jobId: string): Promise<EscrowContract | undefined> {
    const result = await this.db.select().from(escrowContracts)
      .where(eq(escrowContracts.jobId, jobId))
      .limit(1);
    return result[0];
  }

  async getEscrowContractsByWallet(walletAddress: string): Promise<EscrowContract[]> {
    return await this.db.select().from(escrowContracts)
      .where(sql`${escrowContracts.clientWallet} = ${walletAddress} OR ${escrowContracts.freelancerWallet} = ${walletAddress}`)
      .orderBy(desc(escrowContracts.createdAt));
  }

  async updateEscrowStatus(id: string, status: string, data?: Partial<EscrowContract>): Promise<EscrowContract | undefined> {
    const updates = { ...data, status, updatedAt: new Date() };
    
    const result = await this.db.update(escrowContracts)
      .set(updates)
      .where(eq(escrowContracts.id, id))
      .returning();
    return result[0];
  }
}

// Use database storage instead of memory storage
export const storage = new DbStorage();
