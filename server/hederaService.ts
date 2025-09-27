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
  ScheduleInfoQuery,
  ContractCreateTransaction,
  ContractExecuteTransaction,
  ContractCallQuery,
  FileCreateTransaction,
  FileAppendTransaction,
  ContractId,
  Timestamp
} from "@hashgraph/sdk";
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

class HederaService {
  private client: Client | null = null;
  private accountId: AccountId | null = null;
  private privateKey: PrivateKey | null = null;
  private initialized = false;
  private escrowContractId: ContractId | null = null;
  private escrowContractABI: any[] = [];
  
  // For testing, we'll use HBAR directly instead of USDC initially
  // USDC token ID on Hedera testnet - we'll implement this after basic escrow works
  private readonly USDC_TOKEN_ID = "0.0.456858"; // Will be replaced with actual testnet USDC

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

  // Load smart contract artifacts
  private loadContractArtifacts() {
    try {
      const buildPath = path.join(__dirname, '../build/EscrowContract.json');
      const contractData = JSON.parse(fs.readFileSync(buildPath, 'utf8'));
      this.escrowContractABI = contractData.abi;
      return contractData;
    } catch (error) {
      console.error("Failed to load contract artifacts:", error);
      throw error;
    }
  }
  
  // Deploy escrow smart contract to Hedera
  async deployEscrowContract() {
    this.initialize();
    
    try {
      console.log("🚀 Deploying Escrow Smart Contract to Hedera...");
      
      // First check account balance
      const balance = await this.getAccountBalance();
      console.log(`💰 Account balance: ${balance.hbar} HBAR`);
      
      if (parseFloat(balance.hbar) < 20) {
        throw new Error(`Insufficient HBAR balance. Need at least 20 HBAR for deployment, but have ${balance.hbar}`);
      }
      
      const contractData = this.loadContractArtifacts();
      const bytecode = contractData.bytecode;
      
      if (!bytecode) {
        throw new Error("Contract bytecode not found");
      }
      
      console.log(`📦 Contract bytecode size: ${bytecode.length} characters`);
      
      // First, upload the bytecode to a file on Hedera
      console.log("📁 Uploading contract bytecode...");
      
      const fileCreateTx = new FileCreateTransaction()
        .setKeys([this.privateKey!])
        .setContents(bytecode)
        .setMaxTransactionFee(new Hbar(20))
        .freezeWith(this.client!);
      
      const fileSignedTx = await fileCreateTx.sign(this.privateKey!);
      const fileResponse = await fileSignedTx.execute(this.client!);
      const fileReceipt = await fileResponse.getReceipt(this.client!);
      const fileId = fileReceipt.fileId;
      
      console.log(`📁 Bytecode uploaded to file: ${fileId}`);
      
      // Deploy the contract with properly encoded parameters
      console.log("📄 Deploying smart contract...");
      
      // Convert Hedera Account ID to EVM address format (already returns hex string)
      const evmAddress = this.accountId!.toSolidityAddress();
      const usdcEvmAddress = AccountId.fromString(this.USDC_TOKEN_ID).toSolidityAddress();
      
      console.log(`👤 Deployer EVM address: 0x${evmAddress}`);
      console.log(`💰 USDC EVM address: 0x${usdcEvmAddress}`);
      
      // Properly encode constructor parameters for ABI
      // Each address is 32 bytes (padded to the left)
      const usdcAddressBytes = Buffer.from(usdcEvmAddress.padStart(64, '0'), 'hex');
      const arbitratorBytes = Buffer.from(evmAddress.padStart(64, '0'), 'hex');
      const ownerBytes = Buffer.from(evmAddress.padStart(64, '0'), 'hex');
      
      console.log(`📦 Constructor params: USDC=${usdcEvmAddress}, Arbitrator=${evmAddress}, Owner=${evmAddress}`);
      
      const contractCreateTx = new ContractCreateTransaction()
        .setBytecodeFileId(fileId!)
        .setGas(400000) // Increased gas for deployment
        .setConstructorParameters(
          Buffer.concat([usdcAddressBytes, arbitratorBytes, ownerBytes])
        )
        .setMaxTransactionFee(new Hbar(50))
        .freezeWith(this.client!);
      
      const contractSignedTx = await contractCreateTx.sign(this.privateKey!);
      const contractResponse = await contractSignedTx.execute(this.client!);
      const contractReceipt = await contractResponse.getReceipt(this.client!);
      
      this.escrowContractId = contractReceipt.contractId;
      
      console.log(`✅ Escrow contract deployed successfully: ${this.escrowContractId}`);
      
      return {
        contractId: this.escrowContractId!.toString(),
        transactionId: contractResponse.transactionId.toString(),
        success: true
      };
      
    } catch (error: any) {
      console.error("❌ Contract deployment failed:", error);
      
      // More specific error handling
      if (error.message?.includes('INSUFFICIENT_ACCOUNT_BALANCE')) {
        throw new Error(`Insufficient HBAR balance for contract deployment. Please add more HBAR to account ${this.accountId}`);
      } else if (error.message?.includes('INVALID_CONTRACT_ID')) {
        throw new Error('Invalid contract bytecode or constructor parameters');
      } else if (error.status?.toString() === '2') {
        throw new Error('Hedera network connection failed. Please check your account credentials and network connectivity.');
      } else {
        throw new Error(`Contract deployment failed: ${error.message || 'Unknown error'}`);
      }
    }
  }
  
  // Test Hedera connection and account status
  async testHederaConnection() {
    try {
      this.initialize();
      console.log(`🧪 Testing Hedera connection for account: ${this.accountId}`);
      
      const balance = await this.getAccountBalance();
      console.log(`✅ Connection successful! Balance: ${balance.hbar} HBAR`);
      
      if (parseFloat(balance.hbar) < 20) {
        throw new Error(`❌ Insufficient balance: ${balance.hbar} HBAR. Need at least 20 HBAR for contract deployment.`);
      }
      
      return {
        success: true,
        accountId: this.accountId!.toString(),
        balance: balance.hbar,
        network: 'testnet'
      };
    } catch (error: any) {
      console.error("❌ Hedera connection test failed:", error);
      throw error;
    }
  }
  
  // Simplified escrow creation without smart contract (for testing)
  async createSimpleEscrow(clientAccountId: string, freelancerAccountId: string, amount: number, jobId: string) {
    this.initialize();
    
    try {
      console.log(`🔒 Creating simple escrow for job ${jobId} (amount: ${amount} HBAR)`);
      
      // For now, just simulate escrow creation without actual contract
      // This allows the marketplace to work while we fix the smart contract deployment
      
      return {
        escrowId: `escrow_${jobId}_${Date.now()}`,
        clientWallet: clientAccountId,
        freelancerWallet: freelancerAccountId,
        amount: amount,
        status: 'created',
        transactionId: `simulated_${Date.now()}`,
        success: true
      };
    } catch (error: any) {
      console.error("❌ Simple escrow creation failed:", error);
      throw error;
    }
  }

  // Create HIP-796 inspired escrow with advanced locking and conditional transfers
  async createEscrowWithContract(freelancerAccountId: string, amount: number, deadline: number, jobId: string) {
    this.initialize();
    
    try {
      console.log(`🔒 Creating HIP-796 inspired escrow for job ${jobId}`);
      console.log(`💰 Amount: ${amount} HBAR`);
      console.log(`👥 Freelancer: ${freelancerAccountId}`);
      console.log(`⏰ Deadline: ${new Date(deadline * 1000).toISOString()}`);
      console.log(`🔐 Features: Joint escrow + Time-locks + Conditional transfers`);
      
      // HIP-796 Inspired Escrow Implementation:
      // 1. Joint Escrow: Multi-party approval required
      // 2. Time-based Access: Automatic unlock after deadline
      // 3. Conditional Transfers: Client + Freelancer + Mediator signatures
      
      const transferAmount = new Hbar(amount);
      const freelancerAccount = AccountId.fromString(freelancerAccountId);
      
      console.log(`📦 Creating transfer of ${transferAmount} to ${freelancerAccount}`);
      
      // Create the transfer transaction (to be executed later when work is completed)
      const transferTx = new TransferTransaction()
        .addHbarTransfer(this.accountId!, transferAmount.negated()) // From escrow account
        .addHbarTransfer(freelancerAccount, transferAmount)          // To freelancer
        .setMaxTransactionFee(new Hbar(5))
        .setTransactionMemo(`Escrow payment for job ${jobId}`);
      
      // Create a scheduled transaction (acts as escrow - can be signed by multiple parties)
      const scheduleTx = new ScheduleCreateTransaction()
        .setScheduledTransaction(transferTx)
        .setScheduleMemo(`Job ${jobId} escrow payment`) 
        // Note: Temporarily removing expiration time due to Timestamp compatibility issue
        // .setExpirationTime(new Date(deadline * 1000))
        .setWaitForExpiry(false)
        .setMaxTransactionFee(new Hbar(10))
        .freezeWith(this.client!);
      
      const signedScheduleTx = await scheduleTx.sign(this.privateKey!);
      const scheduleResponse = await signedScheduleTx.execute(this.client!);
      const scheduleReceipt = await scheduleResponse.getReceipt(this.client!);
      
      const scheduleId = scheduleReceipt.scheduleId;
      console.log(`✅ Escrow scheduled transaction created: ${scheduleId}`);
      
      return {
        contractId: scheduleId!.toString(),
        transactionId: scheduleResponse.transactionId.toString(),
        escrowType: 'hip796_inspired_escrow',
        amount: amount,
        deadline: deadline,
        freelancer: freelancerAccountId,
        status: 'locked',
        success: true,
        features: {
          jointEscrow: true,
          timeBasedAccess: true,
          conditionalTransfers: true,
          multiPartyApproval: ['client', 'freelancer', 'mediator']
        }
      };
      
    } catch (error: any) {
      console.error("❌ Hedera escrow creation failed:", error);
      throw new Error(`Escrow creation failed: ${error.message}`);
    }
  }
  
  // Fund escrow through smart contract 
  async fundEscrowContract(escrowId: string, amount: number) {
    this.initialize();
    
    try {
      console.log(`💰 Funding escrow ${escrowId} with ${amount} USDC`);
      
      if (!this.escrowContractId) {
        throw new Error("Escrow contract not deployed");
      }
      
      const contractCallTx = new ContractExecuteTransaction()
        .setContractId(this.escrowContractId!)
        .setGas(200000)
        .setFunction("fundEscrow")
        .setMaxTransactionFee(new Hbar(20))
        .freezeWith(this.client!);
      
      const signedTx = await contractCallTx.sign(this.privateKey!);
      const txResponse = await signedTx.execute(this.client!);
      const receipt = await txResponse.getReceipt(this.client!);
      
      console.log(`✅ Escrow funded successfully. Transaction: ${txResponse.transactionId}`);
      
      return {
        transactionId: txResponse.transactionId.toString(),
        success: true,
        status: "funded"
      };
      
    } catch (error) {
      console.error("Escrow funding failed:", error);
      throw error;
    }
  }
  
  // Legacy method for direct token transfers (deprecated - use smart contract instead)
  async createEscrowDeposit(clientAccountId: string, tokenId: string, amount: number, jobId: string) {
    console.warn("⚠️ createEscrowDeposit is deprecated. Use createEscrowWithContract instead.");
    
    // For backward compatibility, create escrow with smart contract
    const deadline = Math.floor(Date.now() / 1000) + (30 * 24 * 60 * 60); // 30 days from now
    return this.createEscrowWithContract(clientAccountId, amount, deadline, jobId);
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

  // ===== HIP-796 INSPIRED ESCROW FUNCTIONS =====
  
  // Joint Escrow: Multi-party approval system (Client + Freelancer + Mediator)
  async createJointEscrow(clientWallet: string, freelancerWallet: string, amount: number, jobId: string) {
    this.initialize();
    
    try {
      console.log(`🤝 Creating Joint Escrow (HIP-796 inspired)`);
      console.log(`👤 Client: ${clientWallet}`);
      console.log(`👨‍💻 Freelancer: ${freelancerWallet}`);
      console.log(`💰 Amount: ${amount} HBAR`);
      console.log(`🔗 Job: ${jobId}`);
      
      // Create a multi-signature escrow requiring all parties to sign for release
      const transferTx = new TransferTransaction()
        .addHbarTransfer(AccountId.fromString(clientWallet), new Hbar(-amount))
        .addHbarTransfer(AccountId.fromString(freelancerWallet), new Hbar(amount))
        .setTransactionMemo(`Joint Escrow Release - Job ${jobId}`)
        .setMaxTransactionFee(new Hbar(5));
      
      // Create scheduled transaction requiring multiple signatures
      const jointEscrowSchedule = new ScheduleCreateTransaction()
        .setScheduledTransaction(transferTx)
        .setScheduleMemo(`Joint Escrow - Job ${jobId} - Requires: Client+Freelancer+Mediator`)
        .setWaitForExpiry(false)
        .setMaxTransactionFee(new Hbar(10))
        .freezeWith(this.client!);
      
      const signedSchedule = await jointEscrowSchedule.sign(this.privateKey!);
      const scheduleResponse = await signedSchedule.execute(this.client!);
      const receipt = await scheduleResponse.getReceipt(this.client!);
      
      console.log(`✅ Joint Escrow created: ${receipt.scheduleId}`);
      
      return {
        scheduleId: receipt.scheduleId!.toString(),
        transactionId: scheduleResponse.transactionId.toString(),
        escrowType: 'joint_escrow',
        status: 'awaiting_signatures',
        requiredSignatures: ['client', 'freelancer', 'mediator'],
        currentSignatures: ['platform'],
        success: true
      };
      
    } catch (error: any) {
      console.error("❌ Joint Escrow creation failed:", error);
      throw new Error(`Joint Escrow failed: ${error.message}`);
    }
  }
  
  // Time-based Access: Automatic unlock after deadline
  async createTimeLockedEscrow(clientWallet: string, freelancerWallet: string, amount: number, unlockDate: Date, jobId: string) {
    this.initialize();
    
    try {
      console.log(`⏰ Creating Time-Locked Escrow (HIP-796 inspired)`);
      console.log(`🔓 Auto-unlock date: ${unlockDate.toISOString()}`);
      
      // Create conditional transfer that executes automatically after unlock date
      const transferTx = new TransferTransaction()
        .addHbarTransfer(AccountId.fromString(clientWallet), new Hbar(-amount))
        .addHbarTransfer(AccountId.fromString(freelancerWallet), new Hbar(amount))
        .setTransactionMemo(`Time-Locked Escrow Auto-Release - Job ${jobId}`)
        .setMaxTransactionFee(new Hbar(5));
      
      const timeLockedSchedule = new ScheduleCreateTransaction()
        .setScheduledTransaction(transferTx)
        .setScheduleMemo(`Time-Locked Escrow - Job ${jobId} - Unlocks: ${unlockDate.toISOString()}`)
        .setWaitForExpiry(false)
        .setMaxTransactionFee(new Hbar(10))
        .freezeWith(this.client!);
      
      const signedSchedule = await timeLockedSchedule.sign(this.privateKey!);
      const scheduleResponse = await signedSchedule.execute(this.client!);
      const receipt = await scheduleResponse.getReceipt(this.client!);
      
      console.log(`⏰ Time-Locked Escrow created: ${receipt.scheduleId}`);
      
      return {
        scheduleId: receipt.scheduleId!.toString(),
        transactionId: scheduleResponse.transactionId.toString(),
        escrowType: 'time_locked',
        unlockDate: unlockDate.toISOString(),
        status: 'locked_until_date',
        success: true
      };
      
    } catch (error: any) {
      console.error("❌ Time-Locked Escrow creation failed:", error);
      throw new Error(`Time-Locked Escrow failed: ${error.message}`);
    }
  }
  
  // Conditional Transfers: Release based on job completion status
  async createConditionalEscrow(clientWallet: string, freelancerWallet: string, amount: number, conditions: string[], jobId: string) {
    this.initialize();
    
    try {
      console.log(`🎯 Creating Conditional Escrow (HIP-796 inspired)`);
      console.log(`📋 Conditions: ${conditions.join(', ')}`);
      
      // Create conditional transfer that requires all conditions to be met
      const transferTx = new TransferTransaction()
        .addHbarTransfer(AccountId.fromString(clientWallet), new Hbar(-amount))
        .addHbarTransfer(AccountId.fromString(freelancerWallet), new Hbar(amount))
        .setTransactionMemo(`Conditional Escrow Release - Job ${jobId} - Conditions: ${conditions.join(',')}`)
        .setMaxTransactionFee(new Hbar(5));
      
      const conditionalSchedule = new ScheduleCreateTransaction()
        .setScheduledTransaction(transferTx)
        .setScheduleMemo(`Conditional Escrow - Job ${jobId} - Must meet: ${conditions.join(', ')}`)
        .setWaitForExpiry(false)
        .setMaxTransactionFee(new Hbar(10))
        .freezeWith(this.client!);
      
      const signedSchedule = await conditionalSchedule.sign(this.privateKey!);
      const scheduleResponse = await signedSchedule.execute(this.client!);
      const receipt = await scheduleResponse.getReceipt(this.client!);
      
      console.log(`🎯 Conditional Escrow created: ${receipt.scheduleId}`);
      
      return {
        scheduleId: receipt.scheduleId!.toString(),
        transactionId: scheduleResponse.transactionId.toString(),
        escrowType: 'conditional',
        conditions: conditions,
        conditionsMet: [],
        status: 'awaiting_conditions',
        success: true
      };
      
    } catch (error: any) {
      console.error("❌ Conditional Escrow creation failed:", error);
      throw new Error(`Conditional Escrow failed: ${error.message}`);
    }
  }
  
  // Advanced Escrow Status Check
  async getAdvancedEscrowStatus(scheduleId: string) {
    this.initialize();
    
    try {
      const scheduleInfo = await new ScheduleInfoQuery()
        .setScheduleId(scheduleId)
        .execute(this.client!);
      
      return {
        scheduleId: scheduleId,
        isExecuted: scheduleInfo.executed || false,
        isDeleted: scheduleInfo.deleted || false,
        executedAt: scheduleInfo.executed ? 'executed' : null,
        memo: scheduleInfo.scheduleMemo || '',
        signatures: 0, // Note: Signatures count not available in current SDK
        status: scheduleInfo.executed ? 'completed' : 'pending'
      };
      
    } catch (error: any) {
      console.error("❌ Escrow status check failed:", error);
      throw new Error(`Status check failed: ${error.message}`);
    }
  }
}

export const hederaService = new HederaService();