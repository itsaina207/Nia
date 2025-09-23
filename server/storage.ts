import { type User, type InsertUser, type PaymentLog, type InsertPaymentLog } from "@shared/schema";
import { randomUUID } from "crypto";

// modify the interface with any CRUD methods
// you might need

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  
  // Payment logs methods
  createPaymentLog(log: InsertPaymentLog): Promise<PaymentLog>;
  getPaymentLogs(): Promise<PaymentLog[]>;
}

export class MemStorage implements IStorage {
  private users: Map<string, User>;
  private paymentLogs: Map<string, PaymentLog>;

  constructor() {
    this.users = new Map();
    this.paymentLogs = new Map();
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
}

export const storage = new MemStorage();
