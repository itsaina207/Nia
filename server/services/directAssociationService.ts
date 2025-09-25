import {
  Client,
  AccountId,
  PrivateKey,
  Hbar,
  TokenAssociateTransaction,
  AccountInfoQuery,
  TransactionId,
  TokenInfoQuery,
} from "@hashgraph/sdk";

export interface DirectAssociationRequest {
  accountId: string;
  tokenIds: string[];
  userSignedTransaction: string; // Transaction signée par l'utilisateur en hex
}

export interface DirectAssociationResult {
  transactionId: string;
  status: string;
  associatedTokens: string[];
}

/**
 * Service pour les associations directes de tokens (non-scheduled)
 * Le backend paie les frais mais l'utilisateur doit signer la transaction
 */
export class DirectAssociationService {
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
   * Crée une transaction d'association prête à être signée par l'utilisateur
   * Le backend la pré-configure avec ses infos de paiement
   */
  async prepareAssociationTransaction(
    accountId: string, 
    tokenIds: string[]
  ): Promise<{
    transactionBytes: string;
    transactionId: string;
    nodeAccountIds: string[];
  }> {
    console.log(`🔧 Preparing association transaction for ${accountId} with tokens:`, tokenIds);

    // Vérifications préalables
    await this.validateInputs(accountId, tokenIds);

    // Créer la transaction avec backend comme payer
    const transaction = new TokenAssociateTransaction()
      .setAccountId(accountId)
      .setTokenIds(tokenIds)
      .setTransactionId(TransactionId.generate(this.payerId))
      .setNodeAccountIds([new AccountId(3)]) // Node testnet
      .setMaxTransactionFee(this.maxFee)
      .freezeWith(this.client);

    // Signer avec la clé du backend (payer)
    const signedByPayer = await transaction.sign(this.payerKey);
    
    console.log(`✅ Transaction prepared. ID: ${signedByPayer.transactionId}`);
    
    return {
      transactionBytes: Buffer.from(signedByPayer.toBytes()).toString('hex'),
      transactionId: signedByPayer.transactionId!.toString(),
      nodeAccountIds: signedByPayer.nodeAccountIds!.map(id => id.toString()),
    };
  }

  /**
   * Exécute une transaction signée par l'utilisateur
   */
  async executeSignedTransaction(
    transactionBytes: string
  ): Promise<DirectAssociationResult> {
    console.log(`🚀 Executing user-signed association transaction`);
    
    try {
      // Désérialiser la transaction signée
      const transactionData = Buffer.from(transactionBytes, 'hex');
      const transaction = TokenAssociateTransaction.fromBytes(transactionData);
      
      // Exécuter
      const response = await transaction.execute(this.client);
      const receipt = await response.getReceipt(this.client);
      
      console.log(`✅ Association completed. Status: ${receipt.status}, TX: ${response.transactionId}`);
      
      return {
        transactionId: response.transactionId.toString(),
        status: receipt.status.toString(),
        associatedTokens: [], // TODO: extraire depuis la transaction
      };
    } catch (error: any) {
      console.error(`❌ Association failed:`, error?.message);
      throw new Error(`Association failed: ${error?.message || 'Unknown error'}`);
    }
  }

  /**
   * Vérifications préalables
   */
  private async validateInputs(accountId: string, tokenIds: string[]) {
    // Vérifier l'existence du compte
    try {
      const accountInfo = await new AccountInfoQuery()
        .setAccountId(accountId)
        .execute(this.client);
      console.log(`✅ Account ${accountId} exists, balance: ${accountInfo.balance}`);
    } catch (error) {
      throw new Error(`Account ${accountId} does not exist or is not accessible`);
    }

    // Vérifier l'existence des tokens
    for (const tokenId of tokenIds) {
      try {
        const tokenInfo = await new TokenInfoQuery()
          .setTokenId(tokenId)
          .execute(this.client);
        console.log(`✅ Token ${tokenId} exists: ${tokenInfo.name} (${tokenInfo.symbol})`);
      } catch (error) {
        throw new Error(`Token ${tokenId} does not exist or is not accessible`);
      }
    }

    // Vérifier le solde du payer
    try {
      const payerInfo = await new AccountInfoQuery()
        .setAccountId(this.payerId)
        .execute(this.client);
      console.log(`✅ Payer balance: ${payerInfo.balance}`);
      
      if (payerInfo.balance.toBigNumber().lt(this.maxFee.toBigNumber())) {
        throw new Error(`Insufficient payer balance: ${payerInfo.balance} < ${this.maxFee}`);
      }
    } catch (error) {
      throw new Error(`Payer validation failed: ${error}`);
    }
  }
}