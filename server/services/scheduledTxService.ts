import {
  Client,
  AccountId,
  PrivateKey,
  Hbar,
  Transaction,
  ScheduleCreateTransaction,
  ScheduleSignTransaction,
  ScheduleInfoQuery,
  Status,
} from "@hashgraph/sdk";

/** Types de transactions "programmables" prises en charge */
export type SchedulableBuilder = (args: any) => Transaction;

/** Résultat standardisé */
export interface ScheduleCreateResult {
  scheduleId: string;
  scheduledTransactionId?: string; // disponible après exécution
  transactionId: string;           // txId de la création de schedule
  userSignatureRequired: boolean;
}

/** Info standardisée */
export interface ScheduleInfoResult {
  scheduleId?: string;
  scheduledTransactionId?: string;
  executed?: Date | null;
  deleted?: Date | null;
  signers?: string[];
  adminKey?: string;
}

export class ScheduledTxService {
  private client: Client;
  private payerId: AccountId;
  private payerKey: PrivateKey;
  private maxFee: Hbar;

  constructor(opts: {
    client: Client;
    payerId: string;
    payerKey: string;
    maxFeeHbar?: number;
  }) {
    this.client = opts.client;
    this.payerId = AccountId.fromString(opts.payerId);
    this.payerKey = PrivateKey.fromString(opts.payerKey);
    this.maxFee = new Hbar(opts.maxFeeHbar ?? 20);
  }

  /**
   * Crée un schedule générique en sponsorisant les frais (payer = backend).
   * @param buildTx  fonction qui construit la transaction (ex: TokenAssociateTransaction)
   * @param buildArgs  paramètres passés au builder (ex: {accountId, tokenIds})
   * @param memo  mémo du schedule
   */
  async createSponsoredSchedule(
    buildTx: SchedulableBuilder,
    buildArgs: any,
    memo = "Sponsored scheduled transaction"
  ): Promise<ScheduleCreateResult> {
    try {
      console.log(`🔗 Creating sponsored schedule: ${memo}`);
      
      // 1) Construire la tx schedulable
      const tx = buildTx(buildArgs);

      // 2) Créer le schedule (backend paie)
      const scheduleCreate = await new ScheduleCreateTransaction()
        .setScheduledTransaction(tx)
        .setPayerAccountId(this.payerId)
        .setScheduleMemo(memo)
        .setMaxTransactionFee(this.maxFee)
        .freezeWith(this.client)
        .sign(this.payerKey);

      const resp = await scheduleCreate.execute(this.client);
      const receipt = await resp.getReceipt(this.client);

      console.log(`✅ Sponsored schedule created. Schedule ID: ${receipt.scheduleId}, Transaction: ${resp.transactionId}`);

      return {
        scheduleId: receipt.scheduleId!.toString(),
        transactionId: resp.transactionId.toString(),
        userSignatureRequired: true,
      };
    } catch (error) {
      console.error("Sponsored schedule creation failed:", error);
      throw error;
    }
  }

  /**
   * Signer un schedule (utile pour des flows "admin" ou tests).
   * En prod, c'est plutôt l'UTILISATEUR qui signe via wallet.
   */
  async signSchedule(scheduleId: string) {
    try {
      console.log(`🕒 Signing scheduled transaction: ${scheduleId}`);
      
      const signTx = await new ScheduleSignTransaction()
        .setScheduleId(scheduleId)
        .setMaxTransactionFee(this.maxFee)
        .freezeWith(this.client)
        .sign(this.payerKey);

      const resp = await signTx.execute(this.client);
      const receipt = await resp.getReceipt(this.client);
      
      console.log(`✅ Scheduled transaction signed. Transaction: ${resp.transactionId}`);
      
      return {
        transactionId: resp.transactionId.toString(),
        status: receipt.status.toString(),
      };
    } catch (error) {
      console.error("Schedule signing failed:", error);
      throw error;
    }
  }

  /** Récupérer les infos d'un schedule */
  async getScheduleInfo(scheduleId: string): Promise<ScheduleInfoResult> {
    try {
      const info = await new ScheduleInfoQuery()
        .setScheduleId(scheduleId)
        .execute(this.client);
        
      return {
        scheduleId: info.scheduleId?.toString(),
        scheduledTransactionId: info.scheduledTransactionId?.toString(),
        executed: info.executed ? new Date(Number(info.executed.seconds) * 1000) : null,
        deleted: info.deleted ? new Date(Number(info.deleted.seconds) * 1000) : null,
        signers: info.signers ? info.signers.toString().split(',').filter(s => s.trim()) : [],
        adminKey: info.adminKey?.toString(),
      };
    } catch (error) {
      console.error("Failed to get schedule info:", error);
      throw error;
    }
  }
}