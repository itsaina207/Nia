import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { hederaService } from "./hederaService";
import { insertRegistrationSchema, insertAdminSchema, insertLpTokenSchema, insertLpTokenClaimSchema } from "@shared/schema";
import { resolveToAccountId, isAssociated, validateAccountInput, type HederaNetwork } from "./hederaResolver";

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
        
        // Create LP token record for this payment - user can claim these with their phone number
        try {
          const LP_TOKEN_ID = "0.0.6890233"; // Real LP aMGA Stablecoin token
          
          // Normalize phone number - store in international format for consistency
          const normalizedPhone = normalizePhoneNumber(phone);
          
          const lpToken = await storage.createLpToken({
            paymentLogId: paymentLog.id,
            tokenId: LP_TOKEN_ID, // Use real LP token ID
            baseTokenId: MGA_TOKEN_ID,
            amount: tokensToMint.toString(),
            phoneNumber: normalizedPhone.international, // Store in international format
            status: "pending"
          });
          
          console.log(`LP token record created for phone ${phone} -> ${normalizedPhone.international}: ${lpToken.id} (${tokensToMint} LP tokens, tokenId: ${LP_TOKEN_ID})`);
        } catch (lpError) {
          console.error("Error creating LP token record:", lpError);
          // Don't fail the main payment if LP token creation fails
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
      
      // Step 1: Verify token association before airdrop
      try {
        const associated = await isAssociated(registration.hederaAccountId, LP_TOKEN_ID, network);
        if (!associated) {
          return res.status(400).json({
            error: `Le compte Hedera ${registration.hederaAccountId} n'est pas associé au token ${LP_TOKEN_ID}. L'utilisateur doit d'abord associer le token dans son wallet.`,
            tokenId: LP_TOKEN_ID,
            accountId: registration.hederaAccountId,
            associationRequired: true
          });
        }
        console.log(`✅ Token ${LP_TOKEN_ID} is associated with account ${registration.hederaAccountId}`);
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

  // Remove Liquidity via Pool AMM - single transaction that does everything
  app.post("/api/lp-tokens/remove-liquidity", async (req, res) => {
    try {
      const { walletAddress, lpAmount, minAmountA, minAmountB, receiverAddress } = req.body;
      
      if (!walletAddress || !lpAmount || receiverAddress === undefined) {
        return res.status(400).json({ error: "Missing required fields: walletAddress, lpAmount, receiverAddress" });
      }
      
      // Validate amount
      const amount = parseInt(lpAmount);
      if (isNaN(amount) || amount <= 0) {
        return res.status(400).json({ error: "lpAmount must be a positive integer" });
      }
      
      // Check if user is registered
      const registration = await storage.getRegistrationByWallet(walletAddress);
      if (!registration) {
        return res.status(403).json({ error: "Wallet address not registered. Please register first." });
      }
      
      // Get user's claimed LP tokens
      const lpTokens = await storage.getLpTokensByPhone(registration.phoneNumber);
      const claimedTokens = lpTokens.filter(token => token.status === "claimed");
      
      // Calculate total claimed LP tokens
      const totalClaimedAmount = claimedTokens.reduce((sum, token) => sum + parseFloat(token.amount), 0);
      
      if (totalClaimedAmount < amount) {
        return res.status(400).json({ 
          error: `Insufficient LP tokens. You have ${totalClaimedAmount} claimed LP tokens, but you're trying to redeem ${amount}.` 
        });
      }
      
      console.log(`🔄 Pool removeLiquidity: ${amount} LP tokens for wallet ${walletAddress} (phone: ${registration.phoneNumber})`);
      
      // For now, simulate the pool contract call since we need to deploy it first
      // TODO: Replace with actual pool contract interaction
      const simulatedTransactionId = `0.0.5876043@${Date.now()}`;
      
      console.log(`✅ Pool removeLiquidity successful (simulated). Transaction: ${simulatedTransactionId}`);
      
      // Calculate amounts returned (1:1 for now)
      const amountA = amount; // MGA tokens returned
      const amountB = 0;      // No second asset for now
      
      // Log the redemption
      try {
        await storage.createPaymentLog({
          phone: registration.phoneNumber,
          amount: -amount, // Negative amount indicates redemption
          tokensMinted: -amount,
          transactionId: simulatedTransactionId
        });
      } catch (logError) {
        console.error("Error logging redemption:", logError);
        // Don't fail the redemption if logging fails
      }
      
      // TODO: Process mobile money payout
      console.log(`💰 Mobile money payout: ${amountA} should be sent to phone ${registration.phoneNumber}`);
      
      res.json({
        success: true,
        message: `Successfully removed ${amount} LP tokens from liquidity pool!`,
        transactionId: simulatedTransactionId,
        lpTokensBurned: amount,
        amountA: amountA,
        amountB: amountB,
        tokenId: "0.0.6890233",
        tokenSymbol: "LPaMGA",
        mobileMoneyStatus: "pending",
        phoneNumber: registration.phoneNumber
      });
      
    } catch (error: any) {
      console.error("Error in pool removeLiquidity:", error);
      res.status(500).json({ error: error.message || "Failed to remove liquidity from pool" });
    }
  });

  // Redeem LP tokens endpoint - processes mobile money after user burns tokens from their wallet
  app.post("/api/lp-tokens/redeem", async (req, res) => {
    try {
      const { walletAddress, amount, userBurnTransactionId } = req.body;
      
      if (!walletAddress || !amount || !userBurnTransactionId) {
        return res.status(400).json({ error: "Missing required fields: walletAddress, amount, userBurnTransactionId" });
      }
      
      // Validate amount
      const redeemAmount = parseInt(amount);
      if (isNaN(redeemAmount) || redeemAmount <= 0) {
        return res.status(400).json({ error: "Amount must be a positive integer" });
      }
      
      // Check if user is registered
      const registration = await storage.getRegistrationByWallet(walletAddress);
      if (!registration) {
        return res.status(403).json({ error: "Wallet address not registered. Please register first." });
      }
      
      // Get user's claimed LP tokens
      const lpTokens = await storage.getLpTokensByPhone(registration.phoneNumber);
      const claimedTokens = lpTokens.filter(token => token.status === "claimed");
      
      // Calculate total claimed LP tokens
      const totalClaimedAmount = claimedTokens.reduce((sum, token) => sum + parseFloat(token.amount), 0);
      
      if (totalClaimedAmount < redeemAmount) {
        return res.status(400).json({ 
          error: `Insufficient LP tokens. You have ${totalClaimedAmount} claimed LP tokens, but you're trying to redeem ${redeemAmount}.` 
        });
      }
      
      const LP_TOKEN_ID = "0.0.6890233"; // Real LP aMGA Stablecoin token
      
      console.log(`💰 Processing mobile money payout for ${redeemAmount} LP tokens burned by wallet ${walletAddress} (phone: ${registration.phoneNumber})`);
      console.log(`🔥 User burn transaction: ${userBurnTransactionId}`);
      
      // TODO: Verify the user's burn transaction actually happened (optional for now)
      // We could query the Hedera network to confirm the burn transaction
      
      // TODO: Process mobile money payout
      // For now, we'll log this as a placeholder for mobile money integration
      console.log(`💰 Mobile money payout: ${redeemAmount} should be sent to phone ${registration.phoneNumber}`);
      
      // Create a redemption log entry
      try {
        // Use payment logs to track redemptions with negative amounts
        await storage.createPaymentLog({
          phone: registration.phoneNumber,
          amount: -redeemAmount, // Negative amount indicates redemption
          tokensMinted: -redeemAmount,
          transactionId: userBurnTransactionId // Use user's burn transaction ID
        });
      } catch (logError) {
        console.error("Error logging redemption:", logError);
        // Don't fail the redemption if logging fails
      }
      
      res.json({
        success: true,
        message: `Successfully processed redemption of ${redeemAmount} LP tokens for mobile money!`,
        burnedAmount: redeemAmount,
        userBurnTransactionId: userBurnTransactionId,
        tokenId: LP_TOKEN_ID,
        tokenSymbol: "LPaMGA",
        mobileMoneyStatus: "pending", // TODO: Update when mobile money integration is ready
        phoneNumber: registration.phoneNumber
      });
      
    } catch (error: any) {
      console.error("Error processing LP token redemption:", error);
      res.status(500).json({ error: error.message || "Failed to process LP token redemption" });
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

  const httpServer = createServer(app);

  return httpServer;
}
