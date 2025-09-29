import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { hederaService } from "./hederaService";
import { insertRegistrationSchema, insertAdminSchema, insertLpTokenSchema, insertLpTokenClaimSchema, insertCreditScoreSchema, insertJobCategorySchema, insertUserProfileSchema, insertJobSchema, insertBidSchema, insertEscrowContractSchema } from "@shared/schema";
import { resolveToAccountId, isAssociated, validateAccountInput, type HederaNetwork } from "./hederaResolver";

// Token constants
const MGA_TOKEN_ID = "0.0.6887879"; // Real MGA Stablecoin token
const LP_TOKEN_ID = "0.0.6890233"; // Real LP aMGA Stablecoin token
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
      const { Sender, Date: date, Time: time, Message } = req.body;
      
      // Validate request body using schema
      const validatedData = insertCreditScoreSchema.parse({
        sender: Sender,
        date: date,
        time: time,
        message: Message
      });
      
      console.log(`Credit scoring data received - Sender: ${validatedData.sender}, Date: ${validatedData.date}, Time: ${validatedData.time}, Message: ${validatedData.message}`);
      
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
          created_at: typeof creditScore.createdAt === 'string' ? creditScore.createdAt : creditScore.createdAt.toISOString()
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

  // Endpoint to retroactively create LP tokens for existing payment logs
  app.post("/api/lp-tokens/generate-missing", async (req, res) => {
    try {
      // Get all payment logs
      const paymentLogs = await storage.getPaymentLogs();
      
      // Get existing LP tokens to avoid duplicates
      const existingLpTokens = await storage.getLpTokens();
      const existingPaymentLogIds = new Set(existingLpTokens.map(token => token.paymentLogId));
      
      let createdCount = 0;
      const MGA_TOKEN_ID = "0.0.6887879";
      const LP_TOKEN_ID = "0.0.6890233"; // Real LP aMGA Stablecoin token
      
      // Create LP tokens for payment logs that don't have them yet
      for (const paymentLog of paymentLogs) {
        if (!existingPaymentLogIds.has(paymentLog.id)) {
          try {
            const lpTokenId = `LP-${MGA_TOKEN_ID}-${Date.now()}-${paymentLog.id}`;
            
            // Normalize phone number - store in international format for consistency
            const normalizedPhone = normalizePhoneNumber(paymentLog.phone);
            
            // Create LP tokens record - LP tokens will be minted when claimed
            await storage.createLpToken({
              paymentLogId: paymentLog.id,
              tokenId: LP_TOKEN_ID, // Use real LP token ID
              baseTokenId: MGA_TOKEN_ID,
              amount: paymentLog.tokensMinted.toString(),
              phoneNumber: normalizedPhone.international, // Store in international format
              status: "pending"
            });
            
            createdCount++;
            console.log(`Created LP token for payment log ${paymentLog.id} - phone: ${paymentLog.phone} -> ${normalizedPhone.international}, amount: ${paymentLog.tokensMinted}`);
          } catch (error) {
            console.error(`Error creating LP token for payment log ${paymentLog.id}:`, error);
          }
        }
      }
      
      res.json({
        success: true,
        message: `Generated ${createdCount} missing LP tokens`,
        createdCount,
        totalPaymentLogs: paymentLogs.length,
        existingLpTokens: existingLpTokens.length
      });
      
    } catch (error: any) {
      console.error("Error generating missing LP tokens:", error);
      res.status(500).json({ error: error.message || "Failed to generate LP tokens" });
    }
  });

  // LP Token endpoints
  app.get("/api/lp-tokens", async (req, res) => {
    try {
      const lpTokens = await storage.getLpTokens();
      res.json({ success: true, lpTokens });
    } catch (error: any) {
      console.error("Error fetching LP tokens:", error);
      res.status(500).json({ error: error.message || "Failed to fetch LP tokens" });
    }
  });

  app.get("/api/lp-tokens/phone/:phoneNumber", async (req, res) => {
    try {
      const { phoneNumber } = req.params;
      
      // Get all LP tokens with claims and filter by phone number matching
      const allLpTokens = await storage.getLpTokens();
      const allLpTokensWithClaims = await storage.getLpTokensWithClaims(phoneNumber);
      
      // Filter LP tokens that match the phone number (in any format)
      const matchingTokens = allLpTokensWithClaims.length > 0 
        ? allLpTokensWithClaims
        : allLpTokens.filter(token => {
            return phoneNumbersMatch(token.phoneNumber, phoneNumber);
          });
      
      console.log(`Searching LP tokens for phone ${phoneNumber}:`);
      console.log(`Found ${matchingTokens.length} matching tokens`);
      if (matchingTokens.length > 0) {
        console.log(`Token phone numbers: ${matchingTokens.map(t => t.phoneNumber).join(', ')}`);
      }
      
      res.json({ success: true, lpTokens: matchingTokens });
    } catch (error: any) {
      console.error("Error fetching LP tokens by phone:", error);
      res.status(500).json({ error: error.message || "Failed to fetch LP tokens" });
    }
  });

  // Claim LP tokens endpoint - allows registered users to claim their LP tokens
  app.post("/api/lp-tokens/claim", async (req, res) => {
    try {
      const { lpTokenId, walletAddress } = req.body;
      
      if (!lpTokenId || !walletAddress) {
        return res.status(400).json({ error: "Missing required fields: lpTokenId, walletAddress" });
      }
      
      // Check if user is registered
      const registration = await storage.getRegistrationByWallet(walletAddress);
      if (!registration) {
        return res.status(403).json({ error: "Wallet address not registered. Please register first." });
      }
      
      // Get LP token details
      const lpTokens = await storage.getLpTokensByPhone(registration.phoneNumber);
      const lpToken = lpTokens.find(token => token.id === lpTokenId);
      
      if (!lpToken) {
        return res.status(404).json({ error: "LP token not found for this phone number" });
      }
      
      if (lpToken.status !== "pending") {
        return res.status(400).json({ error: "LP token already claimed or invalid status" });
      }
      
      // Real implementation: Airdrop LP tokens on Hedera blockchain
      const LP_TOKEN_ID = "0.0.6890233"; // Real LP aMGA Stablecoin token
      
      // Check if user has Hedera Account ID for airdrops
      if (!registration.hederaAccountId) {
        return res.status(400).json({ 
          error: "Account ID Hedera manquant. Veuillez mettre à jour votre inscription avec votre Account ID Hedera pour recevoir les airdrops."
        });
      }
      
      console.log(`🪂 Preparing airdrop of ${lpToken.amount} LP tokens (${LP_TOKEN_ID}) to Hedera account ${registration.hederaAccountId}...`);
      
      const network: HederaNetwork = "testnet";
      
      // Step 1: Check token association
      try {
        const associated = await isAssociated(registration.hederaAccountId, LP_TOKEN_ID, network);
        if (!associated) {
          console.log(`🔗 Token ${LP_TOKEN_ID} not associated with account ${registration.hederaAccountId}`);
          
          return res.status(400).json({
            associationRequired: true,
            tokenId: LP_TOKEN_ID,
            accountId: registration.hederaAccountId,
            error: `Le token LP aMGA n'est pas associé à votre compte Hedera. Veuillez associer le token ${LP_TOKEN_ID} dans votre wallet, puis réessayer.`,
            instructions: [
              "1. Ouvrez votre wallet Hedera (HashPack, Blade, etc.)",
              "2. Trouvez l'option 'Associer un token' ou 'Associate Token'",
              `3. Entrez l'ID du token : ${LP_TOKEN_ID}`,
              "4. Confirmez l'association",
              "5. Revenez ici et cliquez à nouveau sur 'Réclamer'"
            ],
            nextStep: "manual_association"
          });
        } else {
          console.log(`✅ Token ${LP_TOKEN_ID} is already associated with account ${registration.hederaAccountId}`);
        }
      } catch (error: any) {
        console.error(`❌ Failed to verify token association:`, error);
        return res.status(500).json({
          error: "Impossible de vérifier l'association du token. Vérifiez que votre Account ID Hedera est valide.",
          details: error.message
        });
      }
      
      let transactionId, pendingAirdrops;
      try {
        // Step 2: Airdrop the exact amount of LP tokens to user's Hedera account
        console.log(`🪂 Airdropping ${lpToken.amount} LP tokens to ${registration.hederaAccountId}...`);
        const airdropResult = await hederaService.airdropTokens(LP_TOKEN_ID, registration.hederaAccountId, parseInt(lpToken.amount));
        
        if (!airdropResult.success) {
          throw new Error(`Failed to airdrop LP tokens`);
        }
        
        console.log(`✅ Successfully airdropped ${lpToken.amount} LP tokens. Transaction: ${airdropResult.transactionId}`);
        console.log(`📨 Pending airdrops created: ${airdropResult.pendingAirdrops.length}`);
        
        // Use the real transaction ID from Hedera
        transactionId = airdropResult.transactionId;
        pendingAirdrops = airdropResult.pendingAirdrops;
        
      } catch (airdropError: any) {
        console.error("❌ Error airdropping LP tokens:", airdropError);
        throw new Error(`Failed to airdrop LP tokens: ${airdropError.message}`);
      }
      
      // Create claim record
      const claim = await storage.createLpTokenClaim({
        lpTokenId: lpToken.id,
        walletAddress: registration.walletAddress,
        phoneNumber: registration.phoneNumber,
        transactionId: transactionId
      });
      
      // Save token operation for tracking
      try {
        await storage.createTokenOperation({
          tokenId: LP_TOKEN_ID,
          operation: "airdrop",
          amount: lpToken.amount,
          transactionId: transactionId,
          supplyBefore: null,
          supplyAfter: null
        });
      } catch (opError) {
        console.error("Error saving token operation:", opError);
        // Don't fail the claim if operation logging fails
      }
      
      // Update LP token status to airdropped (not claimed yet)
      await storage.updateLpTokenStatus(lpToken.id, "airdropped");
      
      console.log(`✅ ${lpToken.amount} LP aMGA tokens airdropped to ${registration.hederaAccountId} for phone ${registration.phoneNumber}. TX: ${transactionId}`);
      
      res.json({
        success: true,
        message: `Successfully airdropped ${parseInt(lpToken.amount).toLocaleString()} LP aMGA tokens! \n\n📨 ${pendingAirdrops.length} airdrop(s) are pending - you may need to claim them in your Hedera wallet.`,
        claim,
        lpToken: { ...lpToken, status: "airdropped" },
        transactionId,
        tokenId: LP_TOKEN_ID,
        tokenSymbol: "LPaMGA",
        pendingAirdrops: pendingAirdrops.length,
        explorerUrl: `https://hashscan.io/testnet/transaction/${transactionId}`
      });
      
    } catch (error: any) {
      console.error("Error claiming LP tokens:", error);
      res.status(500).json({ error: error.message || "Failed to claim LP tokens" });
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

  // Get LP token claims
  app.get("/api/lp-token-claims", async (req, res) => {
    try {
      const claims = await storage.getLpTokenClaims();
      res.json({ success: true, claims });
    } catch (error: any) {
      console.error("Error fetching LP token claims:", error);
      res.status(500).json({ error: error.message || "Failed to fetch LP token claims" });
    }
  });

  app.get("/api/lp-token-claims/wallet/:walletAddress", async (req, res) => {
    try {
      const { walletAddress } = req.params;
      const claims = await storage.getLpTokenClaimsByWallet(walletAddress);
      res.json({ success: true, claims });
    } catch (error: any) {
      console.error("Error fetching LP token claims by wallet:", error);
      res.status(500).json({ error: error.message || "Failed to fetch LP token claims" });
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
      const LP_TOKEN_ID = "0.0.6890233"; // Real LP aMGA Stablecoin token
      
      // Get token information from Hedera
      const [mgaInfo, lpInfo] = await Promise.all([
        hederaService.getTokenInfo(MGA_TOKEN_ID),
        hederaService.getTokenInfo(LP_TOKEN_ID)
      ]);
      
      // Calculate total LP tokens distributed to users
      const allLpTokens = await storage.getLpTokens();
      const totalUserLpTokens = allLpTokens.reduce((sum, token) => {
        return sum + parseFloat(token.amount);
      }, 0);
      
      res.json({
        success: true,
        stats: {
          mgaTotalSupply: mgaInfo?.totalSupply || "0",
          lpTotalSupply: lpInfo?.totalSupply || "0",
          totalUserLpTokens,
          mgaTokenId: MGA_TOKEN_ID,
          lpTokenId: LP_TOKEN_ID
        }
      });
    } catch (error: any) {
      console.error("Error fetching MGA token stats:", error);
      res.status(500).json({ 
        error: error.message || "Erreur lors de la récupération des statistiques du token",
        stats: {
          mgaTotalSupply: "0",
          lpTotalSupply: "0", 
          totalUserLpTokens: 0,
          mgaTokenId: "0.0.6887879",
          lpTokenId: "0.0.6890233"
        }
      });
    }
  });

  // Treasury info endpoint - provides treasury account and LP token info for redeem functionality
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
          accountId: treasuryAccountId,
          lpTokenId: LP_TOKEN_ID
        }
      });
    } catch (error: any) {
      console.error("Error fetching treasury info:", error);
      res.status(500).json({ 
        error: error.message || "Failed to fetch treasury info" 
      });
    }
  });

  // Meta transaction: Redeem LP tokens without user paying gas fees
  app.post("/api/tokens/redeem", async (req, res) => {
    try {
      const { walletAddress, amount } = req.body;
      
      if (!walletAddress || !amount) {
        return res.status(400).json({
          success: false,
          error: "walletAddress and amount are required"
        });
      }

      // Verify user has sufficient LP token claims
      const lpTokenClaims = await storage.getLpTokenClaimsByWallet(walletAddress);
      const totalClaimedTokens = lpTokenClaims.reduce(
        (sum, claim) => sum + (claim.lpToken ? parseFloat(claim.lpToken.amount) : 0), 
        0
      );

      if (amount > totalClaimedTokens) {
        return res.status(400).json({
          success: false,
          error: `Insufficient LP tokens. You have ${totalClaimedTokens}, trying to redeem ${amount}`
        });
      }

      // Get treasury account from environment
      const treasuryAccountId = process.env.HEDERA_ACCOUNT_ID;
      
      if (!treasuryAccountId) {
        return res.status(500).json({
          success: false,
          error: "Treasury account not configured"
        });
      }

      // Use meta transaction with allowance to transfer from user to treasury
      // Backend pays the gas fees, user must have pre-approved the treasury
      const result = await hederaService.transferTokenFromAllowance(
        walletAddress, 
        treasuryAccountId,
        LP_TOKEN_ID, 
        Math.floor(amount)
      );

      if (result.success) {
        console.log(`Meta transaction successful: ${amount} LP tokens from ${walletAddress} to ${treasuryAccountId}`);
        
        res.json({
          success: true,
          transactionId: result.transactionId,
          amount: Math.floor(amount),
          from: walletAddress,
          to: treasuryAccountId
        });
      } else {
        throw new Error("Meta transaction failed");
      }

    } catch (error: any) {
      console.error("Error in meta transaction redeem:", error);
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  });

  // Direct transfer: Track LP token redemption after user transfers directly
  app.post("/api/tokens/redeem-direct", async (req, res) => {
    try {
      const { walletAddress, amount, transactionId } = req.body;
      
      if (!walletAddress || !amount || !transactionId) {
        return res.status(400).json({
          success: false,
          error: "walletAddress, amount, and transactionId are required"
        });
      }

      // Verify user has sufficient LP token claims
      const lpTokenClaims = await storage.getLpTokenClaimsByWallet(walletAddress);
      const totalClaimedTokens = lpTokenClaims.reduce(
        (sum, claim) => sum + (claim.lpToken ? parseFloat(claim.lpToken.amount) : 0), 
        0
      );

      if (amount > totalClaimedTokens) {
        return res.status(400).json({
          success: false,
          error: `Insufficient LP tokens. You have ${totalClaimedTokens}, trying to redeem ${amount}`
        });
      }

      // Log the direct transfer for tracking purposes
      console.log(`Direct transfer tracked: ${amount} LP tokens from ${walletAddress}, Transaction: ${transactionId}`);
      
      // Return success - the transfer was handled directly by the user's wallet
      res.json({
        success: true,
        message: "Direct transfer completed successfully",
        transactionId: transactionId,
        amount: Math.floor(amount),
        from: walletAddress,
        method: "direct_transfer"
      });

    } catch (error: any) {
      console.error("Error tracking direct transfer:", error);
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  });

  // Scheduled Transaction: Sign and execute LP token transfer
  app.post("/api/tokens/schedule-redeem", async (req, res) => {
    try {
      const { walletAddress, scheduleId, amount } = req.body;
      
      if (!walletAddress || !scheduleId || !amount) {
        return res.status(400).json({
          success: false,
          error: "walletAddress, scheduleId, and amount are required"
        });
      }

      // Verify user has sufficient LP token claims
      const lpTokenClaims = await storage.getLpTokenClaimsByWallet(walletAddress);
      const totalClaimedTokens = lpTokenClaims.reduce(
        (sum, claim) => sum + (claim.lpToken ? parseFloat(claim.lpToken.amount) : 0), 
        0
      );

      if (amount > totalClaimedTokens) {
        return res.status(400).json({
          success: false,
          error: `Insufficient LP tokens. You have ${totalClaimedTokens}, trying to redeem ${amount}`
        });
      }

      // Get schedule info first
      const scheduleInfo = await hederaService.getScheduleInfo(scheduleId);
      console.log(`Schedule info for ${scheduleId}:`, scheduleInfo);

      // Sign and execute the scheduled transaction (backend pays fees)
      const result = await hederaService.signAndExecuteScheduledTransaction(scheduleId);
      
      if (result.success) {
        console.log(`Scheduled transaction executed: ${amount} LP tokens from ${walletAddress}, Schedule: ${scheduleId}`);
        
        res.json({
          success: true,
          message: "Scheduled transaction executed successfully",
          transactionId: result.transactionId,
          scheduleId: scheduleId,
          amount: Math.floor(amount),
          from: walletAddress,
          method: "scheduled_transaction",
          status: result.status
        });
      } else {
        throw new Error("Scheduled transaction execution failed");
      }

    } catch (error: any) {
      console.error("Error executing scheduled transaction:", error);
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  });

  // MARKETPLACE ENDPOINTS

  // Job Categories endpoints
  app.get("/api/marketplace/categories", async (req, res) => {
    try {
      const categories = await storage.getJobCategories();
      res.json({ success: true, categories });
    } catch (error: any) {
      console.error("Error fetching job categories:", error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  app.post("/api/marketplace/categories", async (req, res) => {
    try {
      const validatedData = insertJobCategorySchema.parse(req.body);
      const category = await storage.createJobCategory(validatedData);
      res.json({ success: true, category });
    } catch (error: any) {
      console.error("Error creating job category:", error);
      res.status(400).json({ success: false, error: error.message });
    }
  });

  // User Profiles endpoints
  app.get("/api/marketplace/profiles/:walletAddress", async (req, res) => {
    try {
      const { walletAddress } = req.params;
      const profile = await storage.getUserProfileByWallet(walletAddress);
      
      if (!profile) {
        return res.status(404).json({ success: false, error: "Profile not found" });
      }
      
      res.json({ success: true, profile });
    } catch (error: any) {
      console.error("Error fetching user profile:", error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  app.post("/api/marketplace/profiles", async (req, res) => {
    try {
      const validatedData = insertUserProfileSchema.parse(req.body);
      
      // Check if profile already exists
      const existingProfile = await storage.getUserProfileByWallet(validatedData.walletAddress);
      if (existingProfile) {
        return res.status(400).json({ success: false, error: "Profile already exists for this wallet" });
      }
      
      const profile = await storage.createUserProfile(validatedData);
      res.json({ success: true, profile });
    } catch (error: any) {
      console.error("Error creating user profile:", error);
      res.status(400).json({ success: false, error: error.message });
    }
  });

  app.put("/api/marketplace/profiles/:walletAddress", async (req, res) => {
    try {
      const { walletAddress } = req.params;
      const updates = req.body;
      
      const profile = await storage.updateUserProfile(walletAddress, updates);
      
      if (!profile) {
        return res.status(404).json({ success: false, error: "Profile not found" });
      }
      
      res.json({ success: true, profile });
    } catch (error: any) {
      console.error("Error updating user profile:", error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Jobs endpoints
  app.get("/api/marketplace/jobs", async (req, res) => {
    try {
      const { categoryId, status } = req.query;
      const jobs = await storage.getJobs(
        categoryId as string,
        status as string
      );
      res.json({ success: true, jobs });
    } catch (error: any) {
      console.error("Error fetching jobs:", error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  app.get("/api/marketplace/jobs/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const job = await storage.getJobById(id);
      
      if (!job) {
        return res.status(404).json({ success: false, error: "Job not found" });
      }
      
      // Also get bids for this job
      const bids = await storage.getBidsByJob(id);
      
      res.json({ success: true, job, bids });
    } catch (error: any) {
      console.error("Error fetching job:", error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  app.get("/api/marketplace/jobs/client/:clientWallet", async (req, res) => {
    try {
      const { clientWallet } = req.params;
      const jobs = await storage.getJobsByClient(clientWallet);
      res.json({ success: true, jobs });
    } catch (error: any) {
      console.error("Error fetching client jobs:", error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  app.post("/api/marketplace/jobs", async (req, res) => {
    try {
      // Convert deadline string to Date if provided
      const bodyData = { ...req.body };
      if (bodyData.deadline && typeof bodyData.deadline === 'string') {
        bodyData.deadline = new Date(bodyData.deadline);
      }
      
      const validatedData = insertJobSchema.parse(bodyData);
      
      // Create the job first
      const job = await storage.createJob(validatedData);
      
      // Create escrow contract automatically
      try {
        const escrowContract = await storage.createEscrowContract({
          jobId: job.id,
          clientWallet: job.clientWallet,
          freelancerWallet: null, // Will be set when freelancer is selected
          amount: job.budget
        });
        
        // Note: Job already has escrow contract ID through creation
        
        res.json({ 
          success: true, 
          job: { ...job, escrowContractId: escrowContract.id },
          escrowContract,
          requiresEscrowDeposit: true,
          depositAmount: job.budget,
          message: "Mission créée. Veuillez maintenant déposer les fonds en escrow pour publier la mission."
        });
      } catch (escrowError) {
        console.error("Error creating escrow contract:", escrowError);
        // If escrow fails, still return the job but mark it as requiring manual escrow setup
        res.json({ 
          success: true, 
          job,
          requiresEscrowDeposit: true,
          depositAmount: job.budget,
          error: "Escrow creation failed, manual deposit required"
        });
      }
    } catch (error: any) {
      console.error("Error creating job:", error);
      res.status(400).json({ success: false, error: error.message });
    }
  });

  // Escrow deposit endpoint
  app.post("/api/marketplace/escrow/deposit", async (req, res) => {
    try {
      const { jobId, clientWallet, amount } = req.body;
      
      if (!jobId || !clientWallet || !amount) {
        return res.status(400).json({ 
          success: false, 
          error: "Missing required fields: jobId, clientWallet, amount" 
        });
      }

      // Get the job to verify ownership and amount
      const job = await storage.getJobById(jobId);
      if (!job) {
        return res.status(404).json({ 
          success: false, 
          error: "Mission non trouvée" 
        });
      }

      if (job.clientWallet !== clientWallet) {
        return res.status(403).json({ 
          success: false, 
          error: "Vous n'êtes pas autorisé à déposer pour cette mission" 
        });
      }

      if (parseFloat(amount) !== parseFloat(job.budget)) {
        return res.status(400).json({ 
          success: false, 
          error: `Le montant doit être exactement ${job.budget} USDC` 
        });
      }

      // Get the escrow contract
      const escrowContract = await storage.getEscrowContractByJob(jobId);
      if (!escrowContract) {
        return res.status(404).json({ 
          success: false, 
          error: "Contrat d'escrow non trouvé" 
        });
      }

      // Check if user paid with their wallet (REAL HBAR transactions)
      const { scheduleId, transactionId, userPaid } = req.body;
      
      if (userPaid && scheduleId && transactionId) {
        // User paid with their own wallet - REAL transaction!
        console.log(`💰 REAL escrow payment from user wallet: ${clientWallet}`);
        console.log(`📝 Schedule ID: ${scheduleId}`);
        console.log(`🔗 Transaction ID: ${transactionId}`);
        
        // Update escrow contract with real transaction details
        const updatedContract = await storage.updateEscrowStatus(
          escrowContract.id, 
          "funded", // User already paid!
          {
            transactionId: transactionId,
            fundedAt: new Date()
          }
        );

        // Update job status to published since payment is done
        await storage.updateJobStatus(jobId, "open");

        res.json({
          success: true,
          message: "Escrow créé avec votre wallet ! Mission publiée avec succès !",
          escrowContract: updatedContract,
          transactionId: transactionId,
          scheduleId: scheduleId,
          amount: parseFloat(amount),
          status: "funded",
          realPayment: true,
          nextStep: "Votre mission est publiée ! Les freelancers peuvent maintenant postuler."
        });
      } else {
        // Fallback to old system (should not happen)
        console.log(`🔒 Fallback: Creating backend escrow for job ${jobId}`);
        
        const connectionTest = await hederaService.testHederaConnection();
        console.log(`✅ Hedera connection verified: ${connectionTest.balance} HBAR`);
        
        const deadline = Math.floor(Date.now() / 1000) + (30 * 24 * 60 * 60);
        const escrowResult = await hederaService.createEscrowWithContract(
          escrowContract.freelancerWallet || clientWallet,
          parseFloat(amount),
          deadline,
          jobId
        );

        if (escrowResult.success) {
          const updatedContract = await storage.updateEscrowStatus(
            escrowContract.id, 
            "pending",
            {
              transactionId: escrowResult.transactionId,
              fundedAt: new Date()
            }
          );

          await storage.updateJobStatus(jobId, "open");

          res.json({
            success: true,
            message: "Escrow backend créé",
            escrowContract: updatedContract,
            transactionId: escrowResult.transactionId,
            amount: parseFloat(amount),
            status: "pending"
          });
        } else {
          res.status(500).json({
            success: false,
            error: "Échec du dépôt d'escrow."
          });
        }
      }
    } catch (error: any) {
      console.error("Error processing escrow deposit:", error);
      res.status(500).json({ 
        success: false, 
        error: error.message || "Erreur interne du serveur" 
      });
    }
  });

  app.put("/api/marketplace/jobs/:id/status", async (req, res) => {
    try {
      const { id } = req.params;
      const { status, selectedBidId } = req.body;
      
      if (!status) {
        return res.status(400).json({ success: false, error: "Status is required" });
      }
      
      // If accepting a bid, ensure escrow contract is linked to the job
      if (status === "in_progress" && selectedBidId) {
        const existingEscrow = await storage.getEscrowContractByJob(id);
        if (existingEscrow) {
          // Update job with escrow contract ID
          const job = await storage.updateJobStatus(id, status, selectedBidId, existingEscrow.id);
          if (!job) {
            return res.status(404).json({ success: false, error: "Job not found" });
          }
          res.json({ success: true, job });
        } else {
          // No escrow found, update without escrow
          const job = await storage.updateJobStatus(id, status, selectedBidId);
          if (!job) {
            return res.status(404).json({ success: false, error: "Job not found" });
          }
          res.json({ success: true, job });
        }
      } else {
        // Normal status update
        const job = await storage.updateJobStatus(id, status, selectedBidId);
        if (!job) {
          return res.status(404).json({ success: false, error: "Job not found" });
        }
        res.json({ success: true, job });
      }
    } catch (error: any) {
      console.error("Error updating job status:", error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Bids endpoints
  app.get("/api/marketplace/bids/job/:jobId", async (req, res) => {
    try {
      const { jobId } = req.params;
      const bids = await storage.getBidsByJob(jobId);
      res.json({ success: true, bids });
    } catch (error: any) {
      console.error("Error fetching job bids:", error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  app.get("/api/marketplace/bids/freelancer/:freelancerWallet", async (req, res) => {
    try {
      const { freelancerWallet } = req.params;
      const bids = await storage.getBidsByFreelancer(freelancerWallet);
      res.json({ success: true, bids });
    } catch (error: any) {
      console.error("Error fetching freelancer bids:", error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  app.post("/api/marketplace/bids", async (req, res) => {
    try {
      const validatedData = insertBidSchema.parse(req.body);
      
      // Check if freelancer already bid on this job (disabled for testing)
      // const existingBids = await storage.getBidsByJob(validatedData.jobId);
      // const hasBid = existingBids.some(bid => bid.freelancerWallet === validatedData.freelancerWallet);
      
      // if (hasBid) {
      //   return res.status(400).json({ success: false, error: "You have already placed a bid on this job" });
      // }
      
      const bid = await storage.createBid(validatedData);
      res.json({ success: true, bid });
    } catch (error: any) {
      console.error("Error creating bid:", error);
      res.status(400).json({ success: false, error: error.message });
    }
  });

  app.put("/api/marketplace/bids/:id/status", async (req, res) => {
    try {
      const { id } = req.params;
      const { status } = req.body;
      
      if (!status) {
        return res.status(400).json({ success: false, error: "Status is required" });
      }
      
      const bid = await storage.updateBidStatus(id, status);
      
      if (!bid) {
        return res.status(404).json({ success: false, error: "Bid not found" });
      }
      
      res.json({ success: true, bid });
    } catch (error: any) {
      console.error("Error updating bid status:", error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Escrow Contracts endpoints
  app.get("/api/marketplace/escrow/job/:jobId", async (req, res) => {
    try {
      const { jobId } = req.params;
      const contract = await storage.getEscrowContractByJob(jobId);
      
      if (!contract) {
        return res.status(404).json({ success: false, error: "Escrow contract not found" });
      }
      
      res.json({ success: true, contract });
    } catch (error: any) {
      console.error("Error fetching escrow contract:", error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  app.get("/api/marketplace/escrow/wallet/:walletAddress", async (req, res) => {
    try {
      const { walletAddress } = req.params;
      const contracts = await storage.getEscrowContractsByWallet(walletAddress);
      res.json({ success: true, contracts });
    } catch (error: any) {
      console.error("Error fetching wallet escrow contracts:", error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  app.post("/api/marketplace/escrow", async (req, res) => {
    try {
      const validatedData = insertEscrowContractSchema.parse(req.body);
      
      // Check if escrow already exists for this job
      const existingContract = await storage.getEscrowContractByJob(validatedData.jobId);
      if (existingContract) {
        return res.status(400).json({ success: false, error: "Escrow contract already exists for this job" });
      }
      
      const contract = await storage.createEscrowContract(validatedData);
      res.json({ success: true, contract });
    } catch (error: any) {
      console.error("Error creating escrow contract:", error);
      res.status(400).json({ success: false, error: error.message });
    }
  });

  app.put("/api/marketplace/escrow/:id/status", async (req, res) => {
    try {
      const { id } = req.params;
      const { status, ...data } = req.body;
      
      if (!status) {
        return res.status(400).json({ success: false, error: "Status is required" });
      }
      
      const contract = await storage.updateEscrowStatus(id, status, data);
      
      if (!contract) {
        return res.status(404).json({ success: false, error: "Escrow contract not found" });
      }
      
      res.json({ success: true, contract });
    } catch (error: any) {
      console.error("Error updating escrow status:", error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // HEDERA ESCROW INTEGRATION ENDPOINTS
  
  // Early Release Endpoints - for delivery and approval
  app.post("/api/marketplace/escrow/:id/deliver", async (req, res) => {
    try {
      const { id } = req.params;
      const { freelancerWallet } = req.body;
      
      if (!freelancerWallet) {
        return res.status(400).json({ success: false, error: "Freelancer wallet required" });
      }
      
      const contract = await storage.getEscrowContractByJob(id);
      if (!contract) {
        return res.status(404).json({ success: false, error: "Escrow contract not found" });
      }
      
      if (contract.status !== "funded") {
        return res.status(400).json({ success: false, error: "Escrow must be funded before delivery" });
      }
      
      if (contract.freelancerWallet !== freelancerWallet) {
        return res.status(403).json({ success: false, error: "Only the assigned freelancer can mark work as delivered" });
      }
      
      if (contract.freelancerDelivered) {
        return res.status(400).json({ success: false, error: "Work already marked as delivered" });
      }
      
      // Mark work as delivered
      const updatedContract = await storage.updateEscrowStatus(contract.id, contract.status, {
        freelancerDelivered: true
      });
      
      // Check if both conditions are met for auto-release
      if (updatedContract && updatedContract.clientApproved && updatedContract.freelancerDelivered) {
        // Auto-release funds using Hedera scheduled transaction signature
        try {
          console.log(`🚀 Auto-releasing escrow funds for job ${id} - both conditions met!`);
          
          // Execute the real Hedera scheduled transaction to release funds
          if (!updatedContract.contractAddress) {
            throw new Error("No scheduled transaction ID found for this escrow");
          }
          
          const releaseResult = await hederaService.signAndExecuteScheduledTransaction(
            updatedContract.contractAddress // This is the schedule ID from the escrow creation
          );
          
          console.log(`✅ Scheduled transaction executed successfully: ${releaseResult.transactionId}`);
          
          // Update status to released with transaction details
          await storage.updateEscrowStatus(contract.id, "released", {
            releasedAt: new Date(),
            transactionId: releaseResult.transactionId // Store release transaction ID
          });
          
          res.json({ 
            success: true, 
            message: "Travail marqué comme livré et fonds libérés automatiquement !",
            contract: updatedContract,
            autoReleased: true
          });
        } catch (releaseError) {
          console.error("Auto-release failed:", releaseError);
          res.json({ 
            success: true, 
            message: "Travail marqué comme livré. En attente d'approbation client.",
            contract: updatedContract,
            autoReleased: false
          });
        }
      } else {
        res.json({ 
          success: true, 
          message: "Travail marqué comme livré. En attente d'approbation client.",
          contract: updatedContract,
          autoReleased: false
        });
      }
      
    } catch (error: any) {
      console.error("Error marking work as delivered:", error);
      res.status(500).json({ success: false, error: error.message });
    }
  });
  
  app.post("/api/marketplace/escrow/:id/approve", async (req, res) => {
    try {
      const { id } = req.params;
      const { clientWallet } = req.body;
      
      if (!clientWallet) {
        return res.status(400).json({ success: false, error: "Client wallet required" });
      }
      
      const contract = await storage.getEscrowContractByJob(id);
      if (!contract) {
        return res.status(404).json({ success: false, error: "Escrow contract not found" });
      }
      
      if (contract.status !== "funded") {
        return res.status(400).json({ success: false, error: "Escrow must be funded before approval" });
      }
      
      if (contract.clientWallet !== clientWallet) {
        return res.status(403).json({ success: false, error: "Only the client can approve work" });
      }
      
      if (!contract.freelancerDelivered) {
        return res.status(400).json({ success: false, error: "Work must be delivered before approval" });
      }
      
      if (contract.clientApproved) {
        return res.status(400).json({ success: false, error: "Work already approved" });
      }
      
      // Mark work as approved
      const updatedContract = await storage.updateEscrowStatus(contract.id, contract.status, {
        clientApproved: true
      });
      
      // Check if both conditions are met for auto-release
      if (updatedContract && updatedContract.clientApproved && updatedContract.freelancerDelivered) {
        // Auto-release funds using Hedera scheduled transaction signature
        try {
          console.log(`🚀 Auto-releasing escrow funds for job ${id} - client approved!`);
          
          // Execute the real Hedera scheduled transaction to release funds
          if (!updatedContract.contractAddress) {
            throw new Error("No scheduled transaction ID found for this escrow");
          }
          
          const releaseResult = await hederaService.signAndExecuteScheduledTransaction(
            updatedContract.contractAddress // This is the schedule ID from the escrow creation
          );
          
          console.log(`✅ Scheduled transaction executed successfully: ${releaseResult.transactionId}`);
          
          // Update status to released with transaction details
          await storage.updateEscrowStatus(contract.id, "released", {
            releasedAt: new Date(),
            transactionId: releaseResult.transactionId // Store release transaction ID
          });
          
          res.json({ 
            success: true, 
            message: "Travail approuvé et fonds libérés automatiquement au freelancer !",
            contract: updatedContract,
            autoReleased: true
          });
        } catch (releaseError) {
          console.error("Auto-release failed:", releaseError);
          res.json({ 
            success: true, 
            message: "Travail approuvé par le client.",
            contract: updatedContract,
            autoReleased: false
          });
        }
      } else {
        res.json({ 
          success: true, 
          message: "Travail approuvé par le client.",
          contract: updatedContract,
          autoReleased: false
        });
      }
      
    } catch (error: any) {
      console.error("Error approving work:", error);
      res.status(500).json({ success: false, error: error.message });
    }
  });
  
  app.post("/api/marketplace/escrow/:id/fund", async (req, res) => {
    try {
      const { id } = req.params;
      const { clientPrivateKey } = req.body; // In production, use proper wallet integration
      
      const contract = await storage.getEscrowContractByJob(id);
      if (!contract) {
        return res.status(404).json({ success: false, error: "Escrow contract not found" });
      }
      
      if (contract.status !== "pending") {
        return res.status(400).json({ success: false, error: "Contract is not in pending status" });
      }
      
      // TODO: Implement Hedera Smart Contract escrow funding
      // This would involve:
      // 1. Creating a smart contract on Hedera
      // 2. Transferring USDC to the contract
      // 3. Setting up release conditions
      
      // For now, simulate the funding
      const updatedContract = await storage.updateEscrowStatus(id, "funded", {
        fundedAt: new Date(),
        transactionId: "simulated-tx-" + Date.now(),
        contractAddress: "0.0.simulated"
      });
      
      res.json({ 
        success: true, 
        contract: updatedContract,
        message: "Escrow funded successfully (simulated)"
      });
    } catch (error: any) {
      console.error("Error funding escrow:", error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  app.post("/api/marketplace/escrow/:id/release", async (req, res) => {
    try {
      const { id } = req.params;
      
      const contract = await storage.getEscrowContractByJob(id);
      if (!contract) {
        return res.status(404).json({ success: false, error: "Escrow contract not found" });
      }
      
      if (contract.status !== "funded") {
        return res.status(400).json({ success: false, error: "Contract is not funded" });
      }
      
      // TODO: Implement Hedera Smart Contract escrow release
      // This would trigger the smart contract to release funds to freelancer
      
      const updatedContract = await storage.updateEscrowStatus(id, "released", {
        releasedAt: new Date()
      });
      
      res.json({ 
        success: true, 
        contract: updatedContract,
        message: "Escrow released successfully (simulated)"
      });
    } catch (error: any) {
      console.error("Error releasing escrow:", error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // ===== HIP-796 INSPIRED ESCROW ENDPOINTS =====
  
  // Joint Escrow: Multi-party approval system
  app.post("/api/marketplace/escrow/joint", async (req, res) => {
    try {
      const { clientWallet, freelancerWallet, amount, jobId } = req.body;
      
      if (!clientWallet || !freelancerWallet || !amount || !jobId) {
        return res.status(400).json({ 
          success: false, 
          error: "Missing required fields: clientWallet, freelancerWallet, amount, jobId" 
        });
      }

      console.log(`🤝 Creating Joint Escrow (HIP-796) for job ${jobId}`);
      
      const jointEscrowResult = await hederaService.createJointEscrow(
        clientWallet,
        freelancerWallet, 
        parseFloat(amount),
        jobId
      );

      res.json({
        success: true,
        message: "Joint Escrow créé avec succès ! Nécessite signatures: Client + Freelancer + Médiateur",
        escrow: jointEscrowResult,
        nextSteps: [
          "Le client doit signer la transaction",
          "Le freelancer doit signer la transaction", 
          "Le médiateur doit signer pour libérer les fonds"
        ]
      });
      
    } catch (error: any) {
      console.error("Joint Escrow creation failed:", error);
      res.status(500).json({ success: false, error: error.message });
    }
  });
  
  // Time-Locked Escrow: Automatic unlock after deadline
  app.post("/api/marketplace/escrow/time-locked", async (req, res) => {
    try {
      const { clientWallet, freelancerWallet, amount, unlockDate, jobId } = req.body;
      
      if (!clientWallet || !freelancerWallet || !amount || !unlockDate || !jobId) {
        return res.status(400).json({ 
          success: false, 
          error: "Missing required fields: clientWallet, freelancerWallet, amount, unlockDate, jobId" 
        });
      }

      console.log(`⏰ Creating Time-Locked Escrow (HIP-796) for job ${jobId}`);
      
      const timeLockedResult = await hederaService.createTimeLockedEscrow(
        clientWallet,
        freelancerWallet,
        parseFloat(amount),
        new Date(unlockDate),
        jobId
      );

      res.json({
        success: true,
        message: `Escrow verrouillé temporellement créé ! Se déverrouillera automatiquement le ${new Date(unlockDate).toLocaleDateString()}`,
        escrow: timeLockedResult,
        features: {
          autoUnlock: true,
          unlockDate: new Date(unlockDate).toISOString(),
          escrowType: "time_locked"
        }
      });
      
    } catch (error: any) {
      console.error("Time-Locked Escrow creation failed:", error);
      res.status(500).json({ success: false, error: error.message });
    }
  });
  
  // Conditional Escrow: Release based on job completion conditions
  app.post("/api/marketplace/escrow/conditional", async (req, res) => {
    try {
      const { clientWallet, freelancerWallet, amount, conditions, jobId } = req.body;
      
      if (!clientWallet || !freelancerWallet || !amount || !conditions || !jobId) {
        return res.status(400).json({ 
          success: false, 
          error: "Missing required fields: clientWallet, freelancerWallet, amount, conditions[], jobId" 
        });
      }

      console.log(`🎯 Creating Conditional Escrow (HIP-796) for job ${jobId}`);
      
      const conditionalResult = await hederaService.createConditionalEscrow(
        clientWallet,
        freelancerWallet,
        parseFloat(amount),
        conditions,
        jobId
      );

      res.json({
        success: true,
        message: `Escrow conditionnel créé ! Sera libéré quand toutes les conditions seront remplies`,
        escrow: conditionalResult,
        conditions: {
          total: conditions.length,
          required: conditions,
          completed: []
        }
      });
      
    } catch (error: any) {
      console.error("Conditional Escrow creation failed:", error);
      res.status(500).json({ success: false, error: error.message });
    }
  });
  
  // Advanced Escrow Status Check
  app.get("/api/marketplace/escrow/status/:scheduleId", async (req, res) => {
    try {
      const { scheduleId } = req.params;
      
      console.log(`📊 Checking Advanced Escrow Status for ${scheduleId}`);
      
      const statusResult = await hederaService.getAdvancedEscrowStatus(scheduleId);

      res.json({
        success: true,
        status: statusResult,
        features: {
          hip796Inspired: true,
          realTimeStatus: true,
          advancedTracking: true
        }
      });
      
    } catch (error: any) {
      console.error("Escrow status check failed:", error);
      res.status(500).json({ success: false, error: error.message });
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

  const httpServer = createServer(app);

  return httpServer;
}
