// Support for ScheduleSignTransaction in WalletConnect
import { DAppSigner } from "@hashgraph/hedera-wallet-connect";
import { ScheduleSignTransaction } from "@hashgraph/sdk";

export class WalletConnectScheduleSupport {
  
  static async signScheduledTransaction(
    signer: DAppSigner, 
    scheduleId: string
  ): Promise<{ transactionId: string; success: boolean }> {
    try {
      console.log(`🔐 WalletConnect: Signing scheduled transaction ${scheduleId}`);
      
      // Créer la ScheduleSignTransaction
      const scheduleSignTx = new ScheduleSignTransaction()
        .setScheduleId(scheduleId);
      
      // Exécuter via WalletConnect (l'utilisateur va signer dans son wallet)
      const txResponse = await scheduleSignTx.executeWithSigner(signer);
      const receipt = await txResponse.getReceipt(signer);
      
      console.log(`✅ WalletConnect: Scheduled transaction signed. TX: ${txResponse.transactionId}`);
      
      return {
        transactionId: txResponse.transactionId.toString(),
        success: true
      };
      
    } catch (error: any) {
      console.error("WalletConnect scheduled transaction signing failed:", error);
      
      // Messages d'erreur spécifiques
      if (error.message?.includes("rejected") || error.message?.includes("denied")) {
        throw new Error("Transaction annulée par l'utilisateur");
      } else if (error.message?.includes("insufficient")) {
        throw new Error("Solde HBAR insuffisant pour les frais de signature");
      } else {
        throw new Error(`Échec de signature: ${error.message}`);
      }
    }
  }
  
  // Vérifier si le schedule existe et n'est pas encore exécuté
  static async checkScheduleStatus(
    signer: DAppSigner, 
    scheduleId: string
  ): Promise<{
    exists: boolean;
    executed: boolean;
    deleted: boolean;
    needsSignature: boolean;
  }> {
    try {
      const response = await fetch(`/api/schedule-info/${scheduleId}`);
      const info = await response.json();
      
      return {
        exists: info.success,
        executed: info.scheduleInfo?.executed || false,
        deleted: info.scheduleInfo?.deleted || false,
        needsSignature: !info.scheduleInfo?.executed && !info.scheduleInfo?.deleted
      };
      
    } catch (error) {
      console.error("Error checking schedule status:", error);
      return {
        exists: false,
        executed: false,
        deleted: false,
        needsSignature: false
      };
    }
  }
}