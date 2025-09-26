import { 
  Client, 
  AccountId, 
  PrivateKey, 
  TokenCreateTransaction, 
  TokenMintTransaction, 
  TokenBurnTransaction,
  TokenAirdropTransaction,
  TokenClaimAirdropTransaction,
  TokenAssociateTransaction,
  TransferTransaction,
  TokenSupplyType,
  TokenType,
  Hbar,
  AccountBalanceQuery,
  TokenInfoQuery,
  ScheduleCreateTransaction,
  ScheduleSignTransaction,
  ScheduleInfoQuery
} from "@hashgraph/sdk";

class HederaService {
  private client: Client | null = null;
  private accountId: AccountId | null = null;
  private privateKey: PrivateKey | null = null;
  private initialized = false;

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

  // Escrow service methods for marketplace
  async createEscrowDeposit(clientAccountId: string, tokenId: string, amount: number, jobId: string) {
    this.initialize();
    
    try {
      console.log(`🔒 Creating escrow deposit: ${amount} tokens from ${clientAccountId} for job ${jobId}`);
      
      // Transfer tokens from client to treasury (escrow)
      const transferTx = new TransferTransaction()
        .addApprovedTokenTransfer(tokenId, clientAccountId, -amount)
        .addTokenTransfer(tokenId, this.accountId!, amount)
        .setTransactionMemo(`Escrow deposit for job ${jobId}`)
        .setMaxTransactionFee(new Hbar(20))
        .freezeWith(this.client!);

      const signedTx = await transferTx.sign(this.privateKey!);
      const txResponse = await signedTx.execute(this.client!);
      const receipt = await txResponse.getReceipt(this.client!);
      
      console.log(`✅ Escrow deposit successful. Transaction: ${txResponse.transactionId}`);
      
      return {
        transactionId: txResponse.transactionId.toString(),
        success: true,
        status: "escrowed",
        amount: amount,
        tokenId: tokenId
      };
      
    } catch (error) {
      console.error("Escrow deposit failed:", error);
      throw error;
    }
  }

  async releaseEscrowToFreelancer(freelancerAccountId: string, tokenId: string, amount: number, jobId: string) {
    this.initialize();
    
    try {
      console.log(`💰 Releasing escrow: ${amount} tokens to ${freelancerAccountId} for job ${jobId}`);
      
      // Transfer tokens from treasury to freelancer
      const transferTx = new TransferTransaction()
        .addTokenTransfer(tokenId, this.accountId!, -amount)
        .addTokenTransfer(tokenId, freelancerAccountId, amount)
        .setTransactionMemo(`Escrow release for job ${jobId}`)
        .setMaxTransactionFee(new Hbar(20))
        .freezeWith(this.client!);

      const signedTx = await transferTx.sign(this.privateKey!);
      const txResponse = await signedTx.execute(this.client!);
      const receipt = await txResponse.getReceipt(this.client!);
      
      console.log(`✅ Escrow release successful. Transaction: ${txResponse.transactionId}`);
      
      return {
        transactionId: txResponse.transactionId.toString(),
        success: true,
        status: "released",
        amount: amount,
        tokenId: tokenId
      };
      
    } catch (error) {
      console.error("Escrow release failed:", error);
      throw error;
    }
  }

  async refundEscrowToClient(clientAccountId: string, tokenId: string, amount: number, jobId: string) {
    this.initialize();
    
    try {
      console.log(`🔄 Refunding escrow: ${amount} tokens to ${clientAccountId} for job ${jobId}`);
      
      // Transfer tokens back from treasury to client
      const transferTx = new TransferTransaction()
        .addTokenTransfer(tokenId, this.accountId!, -amount)
        .addTokenTransfer(tokenId, clientAccountId, amount)
        .setTransactionMemo(`Escrow refund for job ${jobId}`)
        .setMaxTransactionFee(new Hbar(20))
        .freezeWith(this.client!);

      const signedTx = await transferTx.sign(this.privateKey!);
      const txResponse = await signedTx.execute(this.client!);
      const receipt = await txResponse.getReceipt(this.client!);
      
      console.log(`✅ Escrow refund successful. Transaction: ${txResponse.transactionId}`);
      
      return {
        transactionId: txResponse.transactionId.toString(),
        success: true,
        status: "refunded",
        amount: amount,
        tokenId: tokenId
      };
      
    } catch (error) {
      console.error("Escrow refund failed:", error);
      throw error;
    }
  }

  async createScheduledTokenAssociation(tokenId: string, accountId: string) {
    this.initialize();
    
    try {
      console.log(`🔗 Creating scheduled token association for ${tokenId} to account ${accountId}...`);
      
      // Create token association transaction
      const associateTx = new TokenAssociateTransaction()
        .setAccountId(accountId)
        .setTokenIds([tokenId])
        .setMaxTransactionFee(new Hbar(20));

      // Create scheduled transaction (user will sign, backend will execute and pay fees)
      const scheduleTx = new ScheduleCreateTransaction()
        .setScheduledTransaction(associateTx)
        .setScheduleMemo(`Token association ${tokenId} for ${accountId}`)
        .setMaxTransactionFee(new Hbar(20))
        .freezeWith(this.client!);

      const signedScheduleTx = await scheduleTx.sign(this.privateKey!);
      const txResponse = await signedScheduleTx.execute(this.client!);
      const receipt = await txResponse.getReceipt(this.client!);
      
      console.log(`✅ Scheduled token association created. Schedule ID: ${receipt.scheduleId}, Transaction: ${txResponse.transactionId}`);
      
      return {
        scheduleId: receipt.scheduleId!.toString(),
        transactionId: txResponse.transactionId.toString(),
        success: true
      };
      
    } catch (error) {
      console.error("Scheduled token association creation failed:", error);
      throw error;
    }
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

  // Scheduled Transactions for Meta-Transactions
  async signAndExecuteScheduledTransaction(scheduleId: string) {
    this.initialize();
    
    try {
      console.log(`🕒 Signing and executing scheduled transaction: ${scheduleId}`);
      
      const scheduleSignTx = new ScheduleSignTransaction()
        .setScheduleId(scheduleId)
        .setMaxTransactionFee(new Hbar(20))
        .freezeWith(this.client!);

      const signedTx = await scheduleSignTx.sign(this.privateKey!);
      const txResponse = await signedTx.execute(this.client!);
      const receipt = await txResponse.getReceipt(this.client!);
      
      console.log(`✅ Scheduled transaction executed. Transaction: ${txResponse.transactionId}`);
      
      return {
        transactionId: txResponse.transactionId.toString(),
        status: receipt.status.toString(),
        success: true
      };
      
    } catch (error) {
      console.error("Scheduled transaction execution failed:", error);
      throw error;
    }
  }

  async getScheduleInfo(scheduleId: string) {
    this.initialize();
    
    try {
      const scheduleInfo = await new ScheduleInfoQuery()
        .setScheduleId(scheduleId)
        .execute(this.client!);
      
      return {
        scheduleId: scheduleInfo.scheduleId?.toString(),
        scheduledTransactionId: scheduleInfo.scheduledTransactionId?.toString(),
        adminKey: scheduleInfo.adminKey?.toString(),
        executed: scheduleInfo.executed,
        deleted: scheduleInfo.deleted
      };
      
    } catch (error) {
      console.error("Failed to get schedule info:", error);
      throw error;
    }
  }

  close() {
    if (this.client) {
      this.client.close();
    }
  }
}

export const hederaService = new HederaService();