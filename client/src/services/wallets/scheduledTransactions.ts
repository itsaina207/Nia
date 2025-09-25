// Scheduled Transactions Support for Hedera Wallets
import { ScheduleSignTransaction } from "@hashgraph/sdk";

export interface ScheduledTransactionInterface {
  signScheduledTransaction(scheduleId: string): Promise<{ transactionId: string; success: boolean }>;
  createScheduledAssociation(tokenId: string, accountId: string): Promise<{ scheduleId: string; success: boolean }>;
}

export class ScheduledTransactionHelper {
  
  // Créer une ScheduleSignTransaction pour les wallets
  static async createScheduleSignTransaction(scheduleId: string) {
    try {
      console.log(`🕒 Creating ScheduleSignTransaction for schedule ID: ${scheduleId}`);
      
      const scheduleSignTx = new ScheduleSignTransaction()
        .setScheduleId(scheduleId);
      
      return scheduleSignTx;
      
    } catch (error) {
      console.error("Failed to create ScheduleSignTransaction:", error);
      throw error;
    }
  }
  
  // Vérifier si le wallet supporte les scheduled transactions
  static isScheduledTransactionSupported(walletType: string): boolean {
    // HashPack et Blade supportent les scheduled transactions
    const supportedWallets = ['hashpack', 'blade', 'walletconnect'];
    return supportedWallets.includes(walletType.toLowerCase());
  }
  
  // Instructions spécifiques par wallet
  static getWalletInstructions(walletType: string, scheduleId: string): string[] {
    switch (walletType.toLowerCase()) {
      case 'hashpack':
        return [
          "1. Ouvrez HashPack",
          "2. Allez dans 'Transactions' > 'Sign Scheduled Transaction'",
          `3. Entrez le Schedule ID: ${scheduleId}`,
          "4. Vérifiez les détails et confirmez",
          "5. L'association s'exécutera automatiquement"
        ];
      
      case 'blade':
        return [
          "1. Ouvrez Blade Wallet",
          "2. Trouvez l'option 'Scheduled Transactions'",
          `3. Entrez le Schedule ID: ${scheduleId}`,
          "4. Signez la transaction",
          "5. L'association se complétera automatiquement"
        ];
      
      case 'walletconnect':
        return [
          "1. Dans votre wallet connecté",
          "2. Cherchez 'Sign Scheduled Transaction'",
          `3. Schedule ID: ${scheduleId}`,
          "4. Confirmez la signature",
          "5. Attendez l'exécution automatique"
        ];
      
      default:
        return [
          "1. Dans votre wallet Hedera",
          "2. Trouvez l'option 'Sign Scheduled Transaction'",
          `3. Entrez le Schedule ID: ${scheduleId}`,
          "4. Confirmez la signature",
          "5. L'association s'exécutera sans frais"
        ];
    }
  }
}