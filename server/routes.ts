import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { hederaService } from "./hederaService";
import { insertRegistrationSchema, insertAdminSchema, insertCreditScoreSchema } from "@shared/schema";
import { smsClassifier } from "./smsClassifier";
import { resolveToAccountId, isAssociated, validateAccountInput, type HederaNetwork } from "./hederaResolver";

// Token constants
const MGA_TOKEN_ID = "0.0.6887879"; // Real MGA Stablecoin token

const USDC_TOKEN_ID = "0.0.6887879"; // Using MGA as USDC for demo purposes

// Phone number normalization utilities for Madagascar
function normalizePhoneNumber(phone: string): { international: string; local: string } {
  // Remove all spaces, dashes, and non-numeric characters except +
  const cleanPhone = phone.replace(/[^\d+]/g, '');
  
  if (cleanPhone.startsWith('+261')) {
    // International format: +261XXXXXXXXX -> local: 0XXXXXXXXX
    const localNumber = '0' + cleanPhone.substring(4);
    return {
      international: cleanPhone,
      local: localNumber
    };
  } else if (cleanPhone.startsWith('261')) {
    // International without +: 261XXXXXXXXX -> local: 0XXXXXXXXX
    const localNumber = '0' + cleanPhone.substring(3);
    const international = '+' + cleanPhone;
    return {
      international,
      local: localNumber
    };
  } else if (cleanPhone.startsWith('0')) {
    // Local format: 0XXXXXXXXX -> international: +261XXXXXXXXX
    const international = '+261' + cleanPhone.substring(1);
    return {
      international,
      local: cleanPhone
    };
  } else if (cleanPhone.startsWith('3') && cleanPhone.length === 9) {
    // Local without 0: 3XXXXXXXX -> 03XXXXXXXX and +2613XXXXXXXX
    const localNumber = '0' + cleanPhone;
    const international = '+261' + cleanPhone;
    return {
      international,
      local: localNumber
    };
  }
  
  // If none of the patterns match, return as-is
  return {
    international: phone,
    local: phone
  };
}

// Check if two phone numbers match (regardless of format)
function phoneNumbersMatch(phone1: string, phone2: string): boolean {
  const normalized1 = normalizePhoneNumber(phone1);
  const normalized2 = normalizePhoneNumber(phone2);
  
  return (
    normalized1.international === normalized2.international ||
    normalized1.local === normalized2.local ||
    normalized1.international === normalized2.local ||
    normalized1.local === normalized2.international
  );
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Initialize default admin if not exists
  const initDefaultAdmin = async () => {
    try {
      console.log("Checking for existing admin...");
      const existingAdmin = await storage.getAdminByEmail("aina.fournier@gmail.com");
      console.log("Existing admin found:", !!existingAdmin);
      
      if (!existingAdmin) {
        console.log("Creating default admin...");
        const newAdmin = await storage.createAdmin({
          email: "aina.fournier@gmail.com",
          password: "test123"
        });
        console.log("Default admin created successfully:", newAdmin.email);
      } else {
        console.log("Admin already exists:", existingAdmin.email);
      }
    } catch (error) {
      console.error("Error during admin initialization:", error);
    }
  };
  
  // Call initialization
  initDefaultAdmin();

  // Admin authentication endpoints
  app.post("/api/admin/login", async (req, res) => {
    try {
      const { email, password } = req.body;
      console.log("Login attempt - email:", email, "password:", password);
      
      if (!email || !password) {
        return res.status(400).json({ error: "Email et mot de passe requis" });
      }
      
      const admin = await storage.getAdminByEmail(email);
      console.log("Found admin:", !!admin);
      if (admin) {
        console.log("Admin email:", admin.email);
        console.log("Admin password:", admin.password);
        console.log("Provided password:", password);
        console.log("Passwords match:", admin.password === password);
      }
      
      if (!admin || admin.password !== password) {
        console.log("Login failed - admin not found or password mismatch");
        return res.status(401).json({ error: "Email ou mot de passe incorrect" });
      }
      
      // Set session
      (req as any).session = (req as any).session || {};
      (req as any).session.adminId = admin.id;
      (req as any).session.isAdmin = true;
      
      res.json({ 
        success: true, 
        admin: { id: admin.id, email: admin.email },
        message: "Connexion réussie"
      });
    } catch (error: any) {
      console.error("Admin login error:", error);
      res.status(500).json({ error: error.message || "Erreur de connexion" });
    }
  });

  app.post("/api/admin/logout", async (req, res) => {
    try {
      if ((req as any).session) {
        (req as any).session.destroy();
      }
      res.json({ success: true, message: "Déconnexion réussie" });
    } catch (error: any) {
      console.error("Admin logout error:", error);
      res.status(500).json({ error: error.message || "Erreur de déconnexion" });
    }
  });

  app.get("/api/admin/me", async (req, res) => {
    try {
      const session = (req as any).session;
      if (!session || !session.isAdmin || !session.adminId) {
        return res.status(401).json({ error: "Non authentifié", isAdmin: false });
      }
      
      const admin = await storage.getAdminByEmail("aina.fournier@gmail.com");
      if (!admin || admin.id !== session.adminId) {
        return res.status(401).json({ error: "Session invalide", isAdmin: false });
      }
      
      res.json({ 
        success: true, 
        isAdmin: true,
        admin: { id: admin.id, email: admin.email }
      });
    } catch (error: any) {
      console.error("Admin me error:", error);
      res.status(500).json({ error: error.message || "Erreur de vérification", isAdmin: false });
    }
  });

  // Hedera token operations
  app.post("/api/tokens/create", async (req, res) => {
    try {
      const { name, symbol, initialSupply } = req.body;
      
      if (!name || !symbol || !initialSupply) {
        return res.status(400).json({ error: "Missing required fields: name, symbol, initialSupply" });
      }
      
      const result = await hederaService.createToken(name, symbol, parseInt(initialSupply));
      res.json(result);
    } catch (error: any) {
      console.error("Token creation error:", error);
      res.status(500).json({ error: error.message || "Token creation failed" });
    }
  });

  app.post("/api/tokens/mint", async (req, res) => {
    try {
      const { tokenId, amount } = req.body;
      
      if (!tokenId || !amount) {
        return res.status(400).json({ error: "Missing required fields: tokenId, amount" });
      }
      
      // Validate inputs
      if (typeof tokenId !== 'string' || !tokenId.match(/^0\.0\.[0-9]+$/)) {
        return res.status(400).json({ error: "Invalid tokenId format. Expected format: 0.0.xxxxx" });
      }
      
      // Validate amount as string and convert to BigInt for precision
      if (typeof amount !== 'string' && typeof amount !== 'number') {
        return res.status(400).json({ error: "Amount must be a string or number" });
      }
      
      const amountStr = amount.toString();
      if (!/^[0-9]+$/.test(amountStr)) {
        return res.status(400).json({ error: "Amount must be a positive integer" });
      }
      
      let parsedAmountBig;
      try {
        parsedAmountBig = BigInt(amountStr);
      } catch (error) {
        return res.status(400).json({ error: "Amount must be a valid integer" });
      }
      
      if (parsedAmountBig <= BigInt(0)) {
        return res.status(400).json({ error: "Amount must be greater than 0" });
      }
      
      // Check if amount exceeds safe integer limits for SDK
      if (parsedAmountBig > BigInt(Number.MAX_SAFE_INTEGER)) {
        return res.status(400).json({ 
          error: `Amount exceeds maximum safe value. Maximum allowed: ${Number.MAX_SAFE_INTEGER}` 
        });
      }
      
      const parsedAmount = Number(parsedAmountBig);
      
      // Get token supply before operation
      const tokenInfoBefore = await hederaService.getTokenInfo(tokenId);
      const supplyBefore = BigInt(tokenInfoBefore.totalSupply);
      
      const result = await hederaService.mintToken(tokenId, parsedAmount);
      
      if (result.success) {
        // Get token supply after operation
        const tokenInfoAfter = await hederaService.getTokenInfo(tokenId);
        const supplyAfter = BigInt(tokenInfoAfter.totalSupply);
        
        // Record the operation (with try/catch to prevent storage errors from masking successful chain tx)
        try {
          await storage.createTokenOperation({
            tokenId,
            operation: "mint",
            amount: amountStr,
            transactionId: result.transactionId,
            supplyBefore: supplyBefore.toString(),
            supplyAfter: supplyAfter.toString()
          });
        } catch (storageError: any) {
          console.error("Failed to record mint operation in history:", storageError);
          // Don't throw - mint already succeeded on chain
        }
      }
      
      res.json(result);
    } catch (error: any) {
      console.error("Token minting error:", error);
      res.status(500).json({ error: error.message || "Token minting failed" });
    }
  });

  app.post("/api/tokens/burn", async (req, res) => {
    try {
      const { tokenId, amount } = req.body;
      
      if (!tokenId || !amount) {
        return res.status(400).json({ error: "Missing required fields: tokenId, amount" });
      }
      
      // Validate inputs
      if (typeof tokenId !== 'string' || !tokenId.match(/^0\.0\.[0-9]+$/)) {
        return res.status(400).json({ error: "Invalid tokenId format. Expected format: 0.0.xxxxx" });
      }
      
      // Validate amount as string and convert to BigInt for precision
      if (typeof amount !== 'string' && typeof amount !== 'number') {
        return res.status(400).json({ error: "Amount must be a string or number" });
      }
      
      const amountStr = amount.toString();
      if (!/^[0-9]+$/.test(amountStr)) {
        return res.status(400).json({ error: "Amount must be a positive integer" });
      }
      
      let parsedAmountBig;
      try {
        parsedAmountBig = BigInt(amountStr);
      } catch (error) {
        return res.status(400).json({ error: "Amount must be a valid integer" });
      }
      
      if (parsedAmountBig <= BigInt(0)) {
        return res.status(400).json({ error: "Amount must be greater than 0" });
      }
      
      // Check if amount exceeds safe integer limits for SDK
      if (parsedAmountBig > BigInt(Number.MAX_SAFE_INTEGER)) {
        return res.status(400).json({ 
          error: `Amount exceeds maximum safe value. Maximum allowed: ${Number.MAX_SAFE_INTEGER}` 
        });
      }
      
      const parsedAmount = Number(parsedAmountBig);
      
      // Get token supply before operation
      const tokenInfoBefore = await hederaService.getTokenInfo(tokenId);
      const supplyBefore = BigInt(tokenInfoBefore.totalSupply);
      
      // Validate that we don't burn more than current supply
      if (parsedAmountBig > supplyBefore) {
        return res.status(400).json({ 
          error: `Cannot burn more tokens than current supply. Requested: ${parsedAmount}, Available: ${supplyBefore.toString()}` 
        });
      }
      
      const result = await hederaService.burnToken(tokenId, parsedAmount);
      
      if (result.success) {
        // Get token supply after operation
        const tokenInfoAfter = await hederaService.getTokenInfo(tokenId);
        const supplyAfter = BigInt(tokenInfoAfter.totalSupply);
        
        // Record the operation (with try/catch to prevent storage errors from masking successful chain tx)
        try {
          await storage.createTokenOperation({
            tokenId,
            operation: "burn",
            amount: amountStr,
            transactionId: result.transactionId,
            supplyBefore: supplyBefore.toString(),
            supplyAfter: supplyAfter.toString()
          });
        } catch (storageError: any) {
          console.error("Failed to record burn operation in history:", storageError);
          // Don't throw - burn already succeeded on chain
        }
      }
      
      res.json(result);
    } catch (error: any) {
      console.error("Token burning error:", error);
      res.status(500).json({ error: error.message || "Token burning failed" });
    }
  });

  app.get("/api/account/balance", async (req, res) => {
    try {
      const balance = await hederaService.getAccountBalance();
      res.json(balance);
    } catch (error: any) {
      console.error("Balance check error:", error);
      res.status(500).json({ error: error.message || "Failed to get balance" });
    }
  });

  // Endpoint to get token balance for a specific account using Mirror Node API
  app.get("/api/account/:accountId/balance", async (req, res) => {
    try {
      const { accountId } = req.params;
      
      // Validate accountId format
      if (!accountId.match(/^0\.0\.[0-9]+$/)) {
        return res.status(400).json({ error: "Invalid accountId format. Expected format: 0.0.xxxxx" });
      }
      
      // Try both testnet and mainnet Mirror Node APIs
      const networks = [
        { name: 'testnet', url: `https://testnet.mirrornode.hedera.com/api/v1/balances?account.id=${accountId}` },
        { name: 'mainnet', url: `https://mainnet-public.mirrornode.hedera.com/api/v1/balances?account.id=${accountId}` }
      ];
      
      let accountData = null;
      let usedNetwork = null;
      
      for (const network of networks) {
        try {
          const response = await fetch(network.url);
          if (response.ok) {
            accountData = await response.json();
            usedNetwork = network.name;
            break;
          }
        } catch (error) {
          console.log(`Failed to fetch from ${network.name}:`, error);
          continue;
        }
      }
      
      if (!accountData) {
        return res.status(404).json({ 
          error: "Account not found on testnet or mainnet",
          accountId,
          mgaBalance: "0"
        });
      }
      
      // Extract account data from balances response
      const accountBalance = accountData.balances?.[0];
      if (!accountBalance) {
        return res.status(404).json({ 
          error: "No balance data found",
          accountId,
          mgaBalance: "0"
        });
      }
      
      // Extract MGA token balance (0.0.6887879)
      const mgaTokenId = "0.0.6887879";
      const mgaToken = accountBalance.tokens?.find((token: any) => token.token_id === mgaTokenId);
      const mgaBalance = mgaToken ? mgaToken.balance.toString() : "0";
      
      res.json({
        accountId,
        network: usedNetwork,
        hbar: accountBalance.balance.toString(),
        mgaBalance,
        mgaTokenId,
        allTokens: accountBalance.tokens || []
      });
    } catch (error: any) {
      console.error("Account balance check error:", error);
      res.status(500).json({ error: error.message || "Failed to get account balance" });
    }
  });

  // Endpoint to get token information including total supply
  app.get("/api/tokens/:tokenId/info", async (req, res) => {
    try {
      const { tokenId } = req.params;
      
      // Validate tokenId format
      if (!tokenId.match(/^0\.0\.[0-9]+$/)) {
        return res.status(400).json({ error: "Invalid tokenId format. Expected format: 0.0.xxxxx" });
      }
      
      const tokenInfo = await hederaService.getTokenInfo(tokenId);
      res.json({ success: true, tokenInfo });
    } catch (error: any) {
      console.error("Token info error:", error);
      res.status(500).json({ error: error.message || "Failed to get token info" });
    }
  });

  // Endpoint to get treasury account information
  app.get("/api/treasury/info", async (req, res) => {
    try {
      const accountBalance = await hederaService.getAccountBalance();
      const accountIdString = process.env.HEDERA_ACCOUNT_ID;
      
      // Extract MGA token balance
      const mgaTokenId = "0.0.6887879";
      let mgaBalance = "0";
      
      // The tokens object is a Map-like structure from Hedera SDK
      if (accountBalance.tokens && (accountBalance.tokens as any)._map) {
        const tokenMap = (accountBalance.tokens as any)._map;
        if (tokenMap.has(mgaTokenId)) {
          mgaBalance = tokenMap.get(mgaTokenId).toString();
        }
      }
      
      res.json({ 
        success: true, 
        treasuryAccount: accountIdString,
        hbarBalance: accountBalance.hbar,
        mgaBalance: mgaBalance
      });
    } catch (error: any) {
      console.error("Treasury info error:", error);
      res.status(500).json({ error: error.message || "Failed to get treasury info" });
    }
  });

  // N8N webhook endpoint for payment processing
  app.post("/api/n8n/payment", async (req, res) => {
    try {
      const { phone, amount } = req.body;
      
      if (!phone || !amount) {
        return res.status(400).json({ error: "Missing required fields: phone, amount" });
      }
      
      console.log(`N8N Payment received - Phone: ${phone}, Amount: ${amount}`);
      
      // Lock to MGA token ID
      const MGA_TOKEN_ID = "0.0.6887879";
      
      // Convert amount to tokens (1:1 ratio for now)
      const tokensToMint = parseInt(amount);
      
      if (tokensToMint <= 0) {
        return res.status(400).json({ error: "Amount must be greater than 0" });
      }
      
      // Mint MGA tokens based on payment amount
      const mintResult = await hederaService.mintToken(MGA_TOKEN_ID, tokensToMint);
      
      if (mintResult.success) {
        console.log(`Successfully minted ${tokensToMint} MGA tokens for phone ${phone}. Transaction: ${mintResult.transactionId}`);
        
        // Save payment log
        const paymentLog = await storage.createPaymentLog({
          phone: phone,
          amount: tokensToMint,
          tokensMinted: tokensToMint,
          transactionId: mintResult.transactionId
        });
        
        // Create MGA claim record for this payment - user can claim MGA tokens directly with their phone number
        try {
          // Normalize phone number - store in international format for consistency
          const normalizedPhone = normalizePhoneNumber(phone);
          
          const mgaClaim = await storage.createMgaClaim({
            paymentLogId: paymentLog.id,
            phoneNumber: normalizedPhone.international, // Store in international format
            mgaAmount: tokensToMint.toString(),
            mgaTokenId: MGA_TOKEN_ID,
            status: "pending"
          });
          
          console.log(`MGA claim record created for phone ${phone} -> ${normalizedPhone.international}: ${mgaClaim.id} (${tokensToMint} MGA tokens)`);
        } catch (claimError) {
          console.error("Error creating MGA claim record:", claimError);
          // Don't fail the main payment if MGA claim creation fails
        }
        
        res.json({
          success: true,
          message: `Payment processed: ${amount} received from ${phone}`,
          tokens_minted: tokensToMint,
          token_id: MGA_TOKEN_ID,
          transaction_id: mintResult.transactionId
        });
      } else {
        throw new Error("Failed to mint tokens");
      }
      
    } catch (error: any) {
      console.error("N8N payment processing error:", error);
      res.status(500).json({ 
        error: error.message || "Payment processing failed",
        success: false
      });
    }
  });

  // Credit scoring webhook endpoint
  app.post("/api/credit-scoring", async (req, res) => {
    try {
      // Log successful credit scoring data reception
      console.log(`📊 Credit scoring data received from: ${req.body.Sender}`);
      
      const { Sender, Date: date, Time: time, Message } = req.body;
      
      // Classify the SMS message using our pattern recognition system
      console.log(`🔍 Classifying message: "${Message}"`);
      const classification = smsClassifier.classifyMessage(Message || "");
      
      console.log(`📋 Message classified as: ${classification.category}${classification.subcategory ? ` - ${classification.subcategory}` : ""} (Score: ${classification.score}, Financial: ${classification.isFinancial})`);
      console.log(`📄 Extracted data:`, JSON.stringify(classification.extractedData));
      
      // Extract amount from classification data
      const extractedAmount = classification.extractedData.amount 
        ? parseInt(classification.extractedData.amount.replace(/[^\d]/g, '')) || 0
        : 0;

      // Determine type based on category
      const getTransactionType = (category: string): string => {
        switch (category) {
          case "P2P Incoming":
            return "INCOMING";
          case "P2P Outgoing":
            return "OUTGOING";
          case "Merchant Payment":
            return "MERCHANT";
          case "Bank to Wallet":
            return "B2W";
          case "Cash In":
            return "CASH_IN";
          case "Airtime/Data":
            return "AIRTIME";
          case "Transaction Failed":
            return "FAILED";
          case "Authentication":
            return "AUTH";
          default:
            return "UNKNOWN";
        }
      };

      // Validate request body using schema
      const validatedData = insertCreditScoreSchema.parse({
        sender: Sender,
        date: date,
        time: time,
        message: Message,
        type: getTransactionType(classification.category),
        amount: extractedAmount,
        category: classification.category,
        subcategory: classification.subcategory,
        isFinancial: classification.isFinancial,
        creditScore: classification.score,
        extractedData: JSON.stringify(classification.extractedData)
      });
      
      console.log(`Credit scoring data received - Sender: ${validatedData.sender}, Date: ${validatedData.date}, Time: ${validatedData.time}`);
      console.log(`📊 Extracted data:`, classification.extractedData);
      
      // Save credit scoring data to database
      const creditScore = await storage.createCreditScore(validatedData);

      res.json({
        success: true,
        message: `Credit scoring data received from ${Sender}`,
        data: {
          id: creditScore.id,
          sender: creditScore.sender,
          date: creditScore.date,
          time: creditScore.time,
          message: creditScore.message,
          created_at: typeof creditScore.createdAt === 'string' ? creditScore.createdAt : creditScore.createdAt.toISOString(),
          type: creditScore.type,
          amount: creditScore.amount
        },
        classification: {
          category: classification.category,
          subcategory: classification.subcategory,
          isFinancial: classification.isFinancial,
          creditScore: classification.score,
          extractedData: classification.extractedData
        }
      });
      
    } catch (error: any) {
      console.error("Credit scoring processing error:", error);
      res.status(500).json({ 
        error: error.message || "Credit scoring processing failed",
        success: false
      });
    }
  });

  // Test endpoint for SMS classification
  app.post("/api/credit-scoring/test-classification", async (req, res) => {
    try {
      const { message } = req.body;
      
      if (!message) {
        return res.status(400).json({
          success: false,
          error: "Message field is required"
        });
      }
      
      console.log("🧪 Testing classification for message:", message);
      const classification = smsClassifier.classifyMessage(message);
      console.log("🧪 Classification result:", JSON.stringify(classification, null, 2));
      
      res.json({
        success: true,
        message: "Message classified successfully",
        input: message,
        classification: classification
      });
      
    } catch (error: any) {
      console.error("🚨 Classification test error:", error);
      res.status(500).json({
        success: false,
        error: error.message || "Classification test failed"
      });
    }
  });

  // Endpoint to get credit scores
  app.get("/api/credit-scores", async (req, res) => {
    try {
      const { sender } = req.query;
      let creditScores;
      
      if (sender && typeof sender === 'string') {
        creditScores = await storage.getCreditScoresBySender(sender);
      } else {
        creditScores = await storage.getCreditScores();
      }
      
      res.json({ success: true, creditScores });
    } catch (error: any) {
      console.error("Error fetching credit scores:", error);
      res.status(500).json({ error: error.message || "Failed to fetch credit scores" });
    }
  });

  // Endpoint to get payment logs
  app.get("/api/payment-logs", async (req, res) => {
    try {
      const logs = await storage.getPaymentLogs();
      res.json({ success: true, logs });
    } catch (error: any) {
      console.error("Error fetching payment logs:", error);
      res.status(500).json({ error: error.message || "Failed to fetch logs" });
    }
  });

  // Endpoint to get token operations history
  app.get("/api/token-operations", async (req, res) => {
    try {
      const { tokenId } = req.query;
      const operations = await storage.getTokenOperations(tokenId as string);
      res.json({ success: true, operations });
    } catch (error: any) {
      console.error("Error fetching token operations:", error);
      res.status(500).json({ error: error.message || "Failed to fetch token operations" });
    }
  });





  // Sign scheduled token association endpoint  
  app.post("/api/scheduled-associations/sign", async (req, res) => {
    try {
      const { scheduleId } = req.body;
      
      if (!scheduleId) {
        return res.status(400).json({ error: "Missing required field: scheduleId" });
      }

      // Sign and execute the scheduled association (backend pays fees)
      const result = await hederaService.signAndExecuteScheduledTransaction(scheduleId);
      
      res.json({
        success: true,
        transactionId: result.transactionId,
        message: "Association du token réalisée avec succès ! Vous pouvez maintenant réclamer vos LP tokens.",
        scheduleId: scheduleId
      });
    } catch (error: any) {
      console.error("Failed to sign scheduled association:", error);
      res.status(500).json({ 
        error: "Échec de l'association du token",
        details: error.message 
      });
    }
  });


  // MGA Claims endpoints
  app.get("/api/mga-claims/phone/:phoneNumber", async (req, res) => {
    try {
      const { phoneNumber } = req.params;
      const normalizedPhone = normalizePhoneNumber(phoneNumber);
      const claims = await storage.getMgaClaimsByPhone(normalizedPhone.international);
      res.json({ success: true, claims });
    } catch (error: any) {
      console.error("Error fetching MGA claims by phone:", error);
      res.status(500).json({ error: error.message || "Failed to fetch MGA claims" });
    }
  });

  app.post("/api/mga-claims/claim", async (req, res) => {
    try {
      const { claimId, walletAddress } = req.body;
      
      if (!claimId || !walletAddress) {
        return res.status(400).json({ error: "Missing required fields: claimId, walletAddress" });
      }
      
      // Check if user is registered
      const registration = await storage.getRegistrationByWallet(walletAddress);
      if (!registration) {
        return res.status(403).json({ error: "Wallet address not registered. Please register first." });
      }
      
      // Get MGA claim details
      const mgaClaims = await storage.getMgaClaimsByPhone(registration.phoneNumber);
      const mgaClaim = mgaClaims.find(claim => claim.id === claimId);
      
      if (!mgaClaim) {
        return res.status(404).json({ error: "MGA claim not found for this phone number" });
      }
      
      if (mgaClaim.status !== "pending") {
        return res.status(400).json({ error: "MGA tokens already claimed or invalid status" });
      }
      
      // Check if user has Hedera Account ID for transfers
      if (!registration.hederaAccountId) {
        return res.status(400).json({ 
          error: "Account ID Hedera manquant. Veuillez mettre à jour votre inscription avec votre Account ID Hedera pour recevoir les tokens MGA."
        });
      }
      
      const MGA_TOKEN_ID = "0.0.6887879"; // MGA Stablecoin token
      const network: HederaNetwork = "testnet";
      
      console.log(`🪂 Preparing transfer of ${mgaClaim.mgaAmount} MGA tokens (${MGA_TOKEN_ID}) to Hedera account ${registration.hederaAccountId}...`);
      
      // Check token association for MGA tokens
      try {
        const associated = await isAssociated(registration.hederaAccountId, MGA_TOKEN_ID, network);
        if (!associated) {
          console.log(`🔗 Token ${MGA_TOKEN_ID} not associated with account ${registration.hederaAccountId}`);
          
          return res.status(400).json({
            associationRequired: true,
            tokenId: MGA_TOKEN_ID,
            accountId: registration.hederaAccountId,
            error: `Le token MGA n'est pas associé à votre compte Hedera. Veuillez associer le token ${MGA_TOKEN_ID} dans votre wallet, puis réessayer.`,
            instructions: [
              "1. Ouvrez votre wallet Hedera (HashPack, Blade, etc.)",
              "2. Trouvez l'option 'Associer un token' ou 'Associate Token'",
              `3. Entrez l'ID du token : ${MGA_TOKEN_ID}`,
              "4. Confirmez l'association",
              "5. Revenez ici et cliquez à nouveau sur 'Réclamer'"
            ]
          });
        }
      } catch (associationError: any) {
        console.error("Association check failed:", associationError);
        return res.status(500).json({ 
          error: "Impossible de vérifier l'association du token",
          details: associationError.message 
        });
      }
      
      // Airdrop MGA tokens to user's account
      try {
        const airdropResult = await hederaService.airdropTokens(
          MGA_TOKEN_ID,
          registration.hederaAccountId,
          parseInt(mgaClaim.mgaAmount)
        );
        
        if (!airdropResult.success) {
          throw new Error("Airdrop failed");
        }
        
        console.log(`✅ Successfully airdropped ${mgaClaim.mgaAmount} MGA tokens to ${registration.hederaAccountId}. TX: ${airdropResult.transactionId}`);
        
        // Update MGA claim status
        const updatedClaim = await storage.updateMgaClaimStatus(mgaClaim.id, walletAddress, airdropResult.transactionId);
        
        // Save token operation for tracking
        try {
          await storage.createTokenOperation({
            tokenId: MGA_TOKEN_ID,
            operation: "airdrop",
            amount: mgaClaim.mgaAmount,
            transactionId: airdropResult.transactionId,
            supplyBefore: null,
            supplyAfter: null
          });
        } catch (opError) {
          console.error("Error saving token operation:", opError);
          // Don't fail the claim if operation logging fails
        }
        
        res.json({
          success: true,
          message: `Successfully claimed ${parseInt(mgaClaim.mgaAmount).toLocaleString()} MGA tokens!`,
          claim: updatedClaim,
          transactionId: airdropResult.transactionId,
          tokenId: MGA_TOKEN_ID,
          tokenSymbol: "MGA",
          explorerUrl: `https://hashscan.io/testnet/transaction/${airdropResult.transactionId}`
        });
        
      } catch (airdropError: any) {
        console.error("Airdrop failed:", airdropError);
        return res.status(500).json({ 
          error: "Impossible d'envoyer les tokens MGA",
          details: airdropError.message 
        });
      }
      
    } catch (error: any) {
      console.error("Error claiming MGA tokens:", error);
      res.status(500).json({ error: error.message || "Failed to claim MGA tokens" });
    }
  });

  app.get("/api/mga-claims", async (req, res) => {
    try {
      const claims = await storage.getMgaClaims();
      res.json({ success: true, claims });
    } catch (error: any) {
      console.error("Error fetching MGA claims:", error);
      res.status(500).json({ error: error.message || "Failed to fetch MGA claims" });
    }
  });

  app.get("/api/mga-claims/wallet/:walletAddress", async (req, res) => {
    try {
      const { walletAddress } = req.params;
      const claims = await storage.getMgaClaimsByWallet(walletAddress);
      res.json({ success: true, claims });
    } catch (error: any) {
      console.error("Error fetching MGA claims by wallet:", error);
      res.status(500).json({ error: error.message || "Failed to fetch MGA claims" });
    }
  });

  // Test endpoints for creating data directly (for simulation)
  app.post("/api/test/payment-log", async (req, res) => {
    try {
      const { phone, amount, tokensMinted, transactionId } = req.body;
      
      if (!phone || !amount || !tokensMinted || !transactionId) {
        return res.status(400).json({ error: "Missing required fields" });
      }
      
      const paymentLog = await storage.createPaymentLog({
        phone,
        amount: parseInt(amount),
        tokensMinted: parseInt(tokensMinted),
        transactionId
      });
      
      res.json({ success: true, paymentLog });
    } catch (error: any) {
      console.error("Error creating test payment log:", error);
      res.status(500).json({ error: error.message || "Failed to create payment log" });
    }
  });

  app.post("/api/test/mga-claim", async (req, res) => {
    try {
      const { paymentLogId, phoneNumber, amount, status } = req.body;
      
      if (!paymentLogId || !phoneNumber || !amount) {
        return res.status(400).json({ error: "Missing required fields" });
      }
      
      const mgaClaim = await storage.createMgaClaim({
        paymentLogId,
        phoneNumber,
        mgaAmount: amount,
        mgaTokenId: "0.0.6887879",
        status: status || "pending"
      });
      
      res.json({ success: true, mgaClaim });
    } catch (error: any) {
      console.error("Error creating test MGA claim:", error);
      res.status(500).json({ error: error.message || "Failed to create MGA claim" });
    }
  });

  // Registration endpoints
  app.post("/api/registrations", async (req, res) => {
    try {
      const validatedData = insertRegistrationSchema.parse(req.body);
      const network: HederaNetwork = "testnet";
      
      let resolvedAccountId: string;
      
      // If user provided hederaAccountId, validate and use it
      if (validatedData.hederaAccountId) {
        const validation = validateAccountInput(validatedData.hederaAccountId);
        if (!validation.isValid) {
          return res.status(400).json({ 
            error: "Format d'Account ID Hedera invalide. Utilisez le format 0.0.123456 ou une adresse EVM 0x..."
          });
        }
        
        try {
          resolvedAccountId = await resolveToAccountId(validatedData.hederaAccountId, network);
        } catch (error: any) {
          return res.status(400).json({ 
            error: `Impossible de résoudre l'Account ID: ${error.message}`
          });
        }
      } else {
        return res.status(400).json({ 
          error: "Account ID Hedera requis pour l'inscription"
        });
      }
      
      // Check if wallet address is already registered
      const existingRegistration = await storage.getRegistrationByWallet(validatedData.walletAddress);
      if (existingRegistration) {
        return res.status(409).json({ 
          error: "Cette adresse wallet est déjà inscrite",
          registration: existingRegistration
        });
      }
      
      // Create registration with resolved Account ID
      const registrationData = {
        ...validatedData,
        hederaAccountId: resolvedAccountId
      };
      
      const registration = await storage.createRegistration(registrationData);
      
      console.log(`\u2705 New registration: wallet ${validatedData.walletAddress} -> Hedera ${resolvedAccountId}`);
      
      res.json({ 
        success: true, 
        registration,
        resolvedAccountId
      });
    } catch (error: any) {
      console.error("Registration error:", error);
      res.status(500).json({ error: error.message || "Inscription échouée" });
    }
  });

  // Update registration with Hedera Account ID
  app.put("/api/registrations/:walletAddress/hedera-account", async (req, res) => {
    try {
      const { walletAddress } = req.params;
      const { hederaAccountId } = req.body;
      const network: HederaNetwork = "testnet";
      
      if (!hederaAccountId) {
        return res.status(400).json({ 
          error: "Account ID Hedera requis" 
        });
      }
      
      // Validate input format
      const validation = validateAccountInput(hederaAccountId);
      if (!validation.isValid) {
        return res.status(400).json({ 
          error: "Format d'Account ID Hedera invalide. Utilisez le format 0.0.123456 ou une adresse EVM 0x..."
        });
      }
      
      // Check if registration exists
      const existingRegistration = await storage.getRegistrationByWallet(walletAddress);
      if (!existingRegistration) {
        return res.status(404).json({ 
          error: "Inscription non trouvée pour cette adresse wallet" 
        });
      }
      
      // Resolve Account ID
      let resolvedAccountId: string;
      try {
        resolvedAccountId = await resolveToAccountId(hederaAccountId, network);
      } catch (error: any) {
        return res.status(400).json({ 
          error: `Impossible de résoudre l'Account ID: ${error.message}`
        });
      }
      
      // Update registration
      const updatedRegistration = await storage.updateRegistrationHederaAccount(walletAddress, resolvedAccountId);
      
      if (!updatedRegistration) {
        return res.status(500).json({ 
          error: "Erreur lors de la mise à jour de l'inscription" 
        });
      }
      
      console.log(`✅ Updated registration: wallet ${walletAddress} -> Hedera ${resolvedAccountId}`);
      
      res.json({ 
        success: true, 
        registration: updatedRegistration,
        resolvedAccountId
      });
    } catch (error: any) {
      console.error("Update registration error:", error);
      res.status(500).json({ error: error.message || "Mise à jour échouée" });
    }
  });

  app.get("/api/registrations/wallet/:address", async (req, res) => {
    try {
      const { address } = req.params;
      const registration = await storage.getRegistrationByWallet(address);
      
      if (registration) {
        res.json({ success: true, registration, isRegistered: true });
      } else {
        res.json({ success: true, registration: null, isRegistered: false });
      }
    } catch (error: any) {
      console.error("Error checking registration:", error);
      res.status(500).json({ error: error.message || "Échec de la vérification d'inscription" });
    }
  });

  app.get("/api/registrations", async (req, res) => {
    try {
      const registrations = await storage.getRegistrations();
      res.json({ success: true, registrations });
    } catch (error: any) {
      console.error("Error fetching registrations:", error);
      res.status(500).json({ error: error.message || "Échec de la récupération des inscriptions" });
    }
  });

  // Get MGA token statistics for portfolio pie chart
  app.get("/api/tokens/mga/stats", async (req, res) => {
    try {
      const MGA_TOKEN_ID = "0.0.6887879"; // Real MGA Stablecoin token
      
      // Get token information from Hedera
      const mgaInfo = await hederaService.getTokenInfo(MGA_TOKEN_ID);
      
      res.json({
        success: true,
        stats: {
          mgaTotalSupply: mgaInfo?.totalSupply || "0",
          mgaTokenId: MGA_TOKEN_ID
        }
      });
    } catch (error: any) {
      console.error("Error fetching MGA token stats:", error);
      res.status(500).json({ 
        error: error.message || "Erreur lors de la récupération des statistiques du token",
        stats: {
          mgaTotalSupply: "0",
          mgaTokenId: "0.0.6887879"
        }
      });
    }
  });

  // Treasury info endpoint - provides treasury account info
  app.get("/api/treasury/info", async (req, res) => {
    try {
      // Get the treasury account from environment (same as the service account)
      const treasuryAccountId = process.env.HEDERA_ACCOUNT_ID;
      
      if (!treasuryAccountId) {
        return res.status(500).json({ 
          error: "Treasury account not configured" 
        });
      }
      
      res.json({
        success: true,
        treasury: {
          accountId: treasuryAccountId
        }
      });
    } catch (error: any) {
      console.error("Error fetching treasury info:", error);
      res.status(500).json({ 
        error: error.message || "Failed to fetch treasury info" 
      });
    }
  });




  // Test Hedera connection endpoint
  app.get("/api/hedera/test", async (req, res) => {
    try {
      const testResult = await hederaService.testHederaConnection();
      res.json({
        success: true,
        message: "Hedera connection successful",
        data: testResult
      });
    } catch (error: any) {
      console.error("Hedera test failed:", error);
      res.status(500).json({
        success: false,
        error: error.message || "Hedera connection test failed"
      });
    }
  });

  // Smart contract deployment test endpoint
  app.post("/api/hedera/deploy-contract", async (req, res) => {
    try {
      // First test connection
      const connectionTest = await hederaService.testHederaConnection();
      
      // Then try to deploy contract
      const deployResult = await hederaService.deployEscrowContract();
      
      res.json({
        success: true,
        message: "Smart contract deployed successfully",
        data: {
          connection: connectionTest,
          deployment: deployResult
        }
      });
    } catch (error: any) {
      console.error("Contract deployment test failed:", error);
      res.status(500).json({
        success: false,
        error: error.message || "Contract deployment failed"
      });
    }
  });

  // Withdrawal request routes
  app.post("/api/withdrawal-requests", async (req, res) => {
    try {
      const { walletAddress, phoneNumber, mgaAmount, transactionId } = req.body;
      
      if (!walletAddress || !phoneNumber || !mgaAmount || !transactionId) {
        return res.status(400).json({ error: "Missing required fields" });
      }

      const withdrawalRequest = await storage.createWithdrawalRequest({
        walletAddress,
        phoneNumber,
        mgaAmount,
        transactionId,
        status: "pending"
      });

      res.json(withdrawalRequest);
    } catch (error: any) {
      console.error("Error creating withdrawal request:", error);
      res.status(500).json({ error: error.message || "Failed to create withdrawal request" });
    }
  });

  app.get("/api/withdrawal-requests", async (req, res) => {
    try {
      const { walletAddress } = req.query;
      const requests = await storage.getWithdrawalRequests();
      
      // Filter by wallet address if provided
      if (walletAddress && typeof walletAddress === 'string') {
        const filteredRequests = requests.filter(r => r.walletAddress === walletAddress);
        return res.json(filteredRequests);
      }
      
      res.json(requests);
    } catch (error: any) {
      console.error("Error fetching withdrawal requests:", error);
      res.status(500).json({ error: error.message || "Failed to fetch withdrawal requests" });
    }
  });

  app.patch("/api/withdrawal-requests/:id/complete", async (req, res) => {
    try {
      const { id } = req.params;
      const updatedRequest = await storage.updateWithdrawalRequestStatus(id);
      
      if (!updatedRequest) {
        return res.status(404).json({ error: "Withdrawal request not found" });
      }

      res.json(updatedRequest);
    } catch (error: any) {
      console.error("Error updating withdrawal request:", error);
      res.status(500).json({ error: error.message || "Failed to update withdrawal request" });
    }
  });

  const httpServer = createServer(app);

  return httpServer;
}
