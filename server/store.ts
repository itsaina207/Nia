// Simple in-memory store for schedule records (en production, utiliser une vraie DB)

export interface ScheduleRecord {
  idempotencyKey?: string;
  kind: string;
  accountId: string;
  tokens: string[];
  scheduleId: string;
  transactionId: string;
  createdAt: string;
  executed?: boolean;
  executedAt?: string;
}

// En mémoire pour le développement - en production, utiliser une vraie base de données
const scheduleRecords = new Map<string, ScheduleRecord>();

export async function storeScheduleRecord(record: ScheduleRecord) {
  const key = record.idempotencyKey || record.scheduleId;
  scheduleRecords.set(key, record);
  console.log(`📝 Stored schedule record: ${key}`);
}

export async function findExistingSchedule(idempotencyKey: string): Promise<ScheduleRecord | null> {
  const record = scheduleRecords.get(idempotencyKey);
  if (record) {
    console.log(`🔍 Found existing schedule for idempotency key: ${idempotencyKey}`);
  }
  return record || null;
}

export async function markScheduleExecuted(scheduleId: string) {
  for (const [key, record] of scheduleRecords.entries()) {
    if (record.scheduleId === scheduleId) {
      record.executed = true;
      record.executedAt = new Date().toISOString();
      console.log(`✅ Marked schedule ${scheduleId} as executed`);
      break;
    }
  }
}

export async function getAllScheduleRecords(): Promise<ScheduleRecord[]> {
  return Array.from(scheduleRecords.values());
}