import { 
  Client, 
  AccountId, 
  PrivateKey, 
  TokenCreateTransaction, 
  TokenMintTransaction, 
  TokenBurnTransaction,
  TokenAirdropTransaction,
  TokenClaimAirdropTransaction,
  TransferTransaction,
  TokenSupplyType,
  TokenType,
  Hbar,
  AccountBalanceQuery,
  TokenInfoQuery
} from "@hashgraph/sdk";
import { ScheduledTxService } from "./services/scheduledTxService";
import { buildTokenAssociateTx } from "./services/builders/tokenAssociateBuilder";
import { getMissingTokenAssociations, areAllTokensAssociated } from "./utils/tokenChecks";

class HederaService {
  private client: Client | null = null;
  private accountId: AccountId | null = null;
  private privateKey: PrivateKey | null = null;

  // Public getter for client
  get hederaClient(): Client {
    this.initialize();
    if (!this.client) {
      throw new Error("Hedera client not initialized");
    }
    return this.client;
  }
  private initialized = false;
  private scheduled?: ScheduledTxService;

  private initialize() {
    if (this.initialized) {
      return;
    }

    // Get account credentials from environment
    const accountIdString = process.env.HEDERA_ACCOUNT_ID;
    const privateKeyString = process.env.HEDERA_PRIVATE_KEY;
    
    if (!accountIdString || !privateKeyString) {
      throw new Error("Hedera credentials not found in environment variables. Please set HEDERA_ACCOUNT_ID and HEDERA_PRIVATE_KEY.");
    }
    
    // Initialize Hedera client with testnet
    this.client = Client.forTestnet();
    this.accountId = AccountId.fromString(accountIdString);
    
    // Handle different private key formats
    try {
      // Try parsing as raw hex string first (most common format)
      if (privateKeyString.startsWith('0x')) {
        this.privateKey = PrivateKey.fromStringECDSA(privateKeyString);
      } else if (privateKeyString.length === 64) {
        // Raw hex string without 0x prefix
        this.privateKey = PrivateKey.fromStringECDSA(privateKeyString);
      } else if (privateKeyString.startsWith('302e')) {
        // DER encoded private key
        this.privateKey = PrivateKey.fromStringDer(privateKeyString);
      } else {
        // Try as ECDSA first, then fallback to ED25519
        try {
          this.privateKey = PrivateKey.fromStringECDSA(privateKeyString);
        } catch {
          this.privateKey = PrivateKey.fromStringED25519(privateKeyString);
        }
      }
    } catch (error) {
      console.error("Failed to parse private key:", error);
      throw new Error("Invalid private key format. Please provide a valid Hedera private key.");
    }
    
    // Set operator
    this.client.setOperator(this.accountId, this.privateKey);
    
    // Initialize scheduled transaction service
    this.scheduled = new ScheduledTxService({
      client: this.client,
      payerId: this.accountId.toString(),
      payerKey: this.privateKey.toString(),
      maxFeeHbar: 20
    });
    
    this.initialized = true;
  }

  async createToken(name: string, symbol: string, initialSupply: number) {
    this.initialize();
    
    try {
      console.log(`Creating token: ${name} (${symbol}) with supply ${initialSupply}`);
      
      const tokenCreateTx = new TokenCreateTransaction()
        .setTokenName(name)
        .setTokenSymbol(symbol)
        .setTokenType(TokenType.FungibleCommon)
        .setSupplyType(TokenSupplyType.Infinite)
        .setInitialSupply(initialSupply)
        .setTreasuryAccountId(this.accountId!)
        .setAdminKey(this.privateKey!)
        .setSupplyKey(this.privateKey!)
        .setMaxTransactionFee(new Hbar(30))
        .freezeWith(this.client!);

      const signedTx = await tokenCreateTx.sign(this.privateKey!);
      const txResponse = await signedTx.execute(this.client!);
      const receipt = await txResponse.getReceipt(this.client!);
      
      const tokenId = receipt.tokenId;
      
      console.log(`Token created successfully: ${tokenId}`);
      
      return {
        tokenId: tokenId?.toString(),
        transactionId: txResponse.transactionId.toString(),
        success: true
      };
      
    } catch (error) {
      console.error("Token creation failed:", error);
      throw error;
    }
  }

  async mintToken(tokenId: string, amount: number) {
    this.initialize();
    
    try {
      console.log(`Minting ${amount} tokens for ${tokenId}`);
      
      const tokenMintTx = new TokenMintTransaction()
        .setTokenId(tokenId)
        .setAmount(amount)
        .setMaxTransactionFee(new Hbar(20))
        .freezeWith(this.client!);

      const signedTx = await tokenMintTx.sign(this.privateKey!);
      const txResponse = await signedTx.execute(this.client!);
      const receipt = await txResponse.getReceipt(this.client!);
      
      console.log(`Tokens minted successfully. Transaction: ${txResponse.transactionId}`);
      
      return {
        transactionId: txResponse.transactionId.toString(),
        success: true
      };
      
    } catch (error) {
      console.error("Token minting failed:", error);
      throw error;
    }
  }

  async burnToken(tokenId: string, amount: number) {
    this.initialize();
    
    try {
      console.log(`Burning ${amount} tokens for ${tokenId}`);
      
      const tokenBurnTx = new TokenBurnTransaction()
        .setTokenId(tokenId)
        .setAmount(amount)
        .setMaxTransactionFee(new Hbar(20))
        .freezeWith(this.client!);

      const signedTx = await tokenBurnTx.sign(this.privateKey!);
      const txResponse = await signedTx.execute(this.client!);
      const receipt = await txResponse.getReceipt(this.client!);
      
      console.log(`Tokens burned successfully. Transaction: ${txResponse.transactionId}`);
      
      return {
        transactionId: txResponse.transactionId.toString(),
        success: true
      };
      
    } catch (error) {
      console.error("Token burning failed:", error);
      throw error;
    }
  }

  // Meta transaction using allowance: Backend transfers tokens from user using pre-approved allowance
  async transferTokenFromAllowance(fromAccountId: string, toAccountId: string, tokenId: string, amount: number) {
    this.initialize();
    
    try {
      console.log(`Meta transaction (allowance): Transferring ${amount} tokens from ${fromAccountId} to ${toAccountId}`);
      
      // Use TransferTransaction with allowance - backend pays fees, transfers user's approved tokens
      const transferTx = new TransferTransaction()
        .addApprovedTokenTransfer(tokenId, fromAccountId, -amount)
        .addTokenTransfer(tokenId, toAccountId, amount)
        .setMaxTransactionFee(new Hbar(20))
        .freezeWith(this.client!);

      const signedTx = await transferTx.sign(this.privateKey!);
      const txResponse = await signedTx.execute(this.client!);
      const receipt = await txResponse.getReceipt(this.client!);
      
      console.log(`Meta transaction (allowance) successful. Transaction: ${txResponse.transactionId}`);
      
      return {
        transactionId: txResponse.transactionId.toString(),
        success: true
      };
      
    } catch (error) {
      console.error("Meta transaction (allowance) failed:", error);
      throw error;
    }
  }

  async getAccountBalance() {
    this.initialize();
    
    try {
      const balance = await new AccountBalanceQuery()
        .setAccountId(this.accountId!)
        .execute(this.client!);
        
      return {
        hbar: balance.hbars.toString(),
        tokens: balance.tokens
      };
    } catch (error) {
      console.error("Failed to get account balance:", error);
      throw error;
    }
  }

  async getTokenInfo(tokenId: string) {
    this.initialize();
    
    try {
      const tokenInfo = await new TokenInfoQuery()
        .setTokenId(tokenId)
        .execute(this.client!);
        
      return {
        tokenId: tokenInfo.tokenId.toString(),
        name: tokenInfo.name,
        symbol: tokenInfo.symbol,
        totalSupply: tokenInfo.totalSupply.toString(),
        decimals: tokenInfo.decimals,
        treasuryAccountId: tokenInfo.treasuryAccountId?.toString(),
        adminKey: tokenInfo.adminKey?.toString(),
        supplyKey: tokenInfo.supplyKey?.toString()
      };
    } catch (error) {
      console.error("Failed to get token info:", error);
      throw error;
    }
  }

  /** Association sponsorisée (multi-token support + idempotence basique) */
  async createSponsoredTokenAssociation(tokenIds: string[], accountId: string) {
    this.initialize();

    try {
      // 1) Vérifier si déjà associé -> ne pas recréer un schedule inutile
      const missing = await getMissingTokenAssociations(this.client!, accountId, tokenIds); 
      if (missing.length === 0) {
        return {
          success: true,
          alreadyAssociated: true,
          userSignatureRequired: false,
          message: "Compte déjà associé à tous les tokens.",
        };
      }

      // 2) Créer le schedule une seule fois (utilise un hash idempotent si tu stockes en DB)
      const result = await this.scheduled!.createSponsoredSchedule(
        buildTokenAssociateTx,
        { accountId, tokenIds: missing },
        `Sponsored association for ${accountId}`
      );

      return {
        success: true,
        scheduleId: result.scheduleId,
        transactionId: result.transactionId,
        userSignatureRequired: true,
        tokensToAssociate: missing,
      };
    } catch (error) {
      console.error("Sponsored scheduled token association creation failed:", error);
      throw error;
    }
  }

  // Legacy method pour compatibilité (single token)
  async createScheduledTokenAssociation(tokenId: string, accountId: string) {
    const result = await this.createSponsoredTokenAssociation([tokenId], accountId);
    return result;
  }

  async airdropTokens(tokenId: string, recipientAccountId: string, amount: number) {
    this.initialize();
    
    try {
      console.log(`🪂 Airdropping ${amount} tokens (${tokenId}) to account ${recipientAccountId}`);
      
      const airdropTx = new TokenAirdropTransaction()
        .addTokenTransfer(tokenId, this.accountId!, -amount) // From treasury
        .addTokenTransfer(tokenId, recipientAccountId, amount) // To recipient
        .setMaxTransactionFee(new Hbar(20))
        .freezeWith(this.client!);

      const signedTx = await airdropTx.sign(this.privateKey!);
      const txResponse = await signedTx.execute(this.client!);
      const record = await txResponse.getRecord(this.client!);
      
      console.log(`✅ Airdrop completed. Transaction: ${txResponse.transactionId}`);
      console.log(`📨 Pending airdrops: ${record.newPendingAirdrops.length}`);
      
      return {
        transactionId: txResponse.transactionId.toString(),
        pendingAirdrops: record.newPendingAirdrops,
        success: true
      };
      
    } catch (error) {
      console.error("Token airdrop failed:", error);
      throw error;
    }
  }

  async claimAirdrop(pendingAirdropId: any) {
    this.initialize();
    
    try {
      console.log(`🎯 Claiming airdrop with ID:`, pendingAirdropId);
      
      const claimTx = new TokenClaimAirdropTransaction()
        .addPendingAirdropId(pendingAirdropId)
        .setMaxTransactionFee(new Hbar(10))
        .freezeWith(this.client!);

      const signedTx = await claimTx.sign(this.privateKey!);
      const txResponse = await signedTx.execute(this.client!);
      const receipt = await txResponse.getReceipt(this.client!);
      
      console.log(`✅ Airdrop claimed successfully. Transaction: ${txResponse.transactionId}`);
      
      return {
        transactionId: txResponse.transactionId.toString(),
        success: true
      };
      
    } catch (error) {
      console.error("Airdrop claim failed:", error);
      throw error;
    }
  }

  // Scheduled Transactions for Meta-Transactions (via factorized service)
  async signAndExecuteScheduledTransaction(scheduleId: string) {
    this.initialize();
    return this.scheduled!.signSchedule(scheduleId);
  }

  async getScheduleInfo(scheduleId: string) {
    this.initialize();
    return this.scheduled!.getScheduleInfo(scheduleId);
  }

  close() {
    if (this.client) {
      this.client.close();
    }
  }
}

export const hederaService = new HederaService();