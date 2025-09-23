import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { hederaService } from "./hederaService";

export async function registerRoutes(app: Express): Promise<Server> {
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
      
      // Get balance before operation
      const balanceBefore = await hederaService.getAccountBalance();
      const supplyBefore = balanceBefore.tokens?.get(tokenId)?.low || 0;
      
      const result = await hederaService.mintToken(tokenId, parseInt(amount));
      
      if (result.success) {
        // Get balance after operation
        const balanceAfter = await hederaService.getAccountBalance();
        const supplyAfter = balanceAfter.tokens?.get(tokenId)?.low || 0;
        
        // Record the operation
        await storage.createTokenOperation({
          tokenId,
          operation: "mint",
          amount: parseInt(amount),
          transactionId: result.transactionId,
          supplyBefore,
          supplyAfter
        });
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
      
      // Get balance before operation
      const balanceBefore = await hederaService.getAccountBalance();
      const supplyBefore = balanceBefore.tokens?.get(tokenId)?.low || 0;
      
      const result = await hederaService.burnToken(tokenId, parseInt(amount));
      
      if (result.success) {
        // Get balance after operation
        const balanceAfter = await hederaService.getAccountBalance();
        const supplyAfter = balanceAfter.tokens?.get(tokenId)?.low || 0;
        
        // Record the operation
        await storage.createTokenOperation({
          tokenId,
          operation: "burn",
          amount: parseInt(amount),
          transactionId: result.transactionId,
          supplyBefore,
          supplyAfter
        });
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
        await storage.createPaymentLog({
          phone: phone,
          amount: tokensToMint,
          tokensMinted: tokensToMint,
          transactionId: mintResult.transactionId
        });
        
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

  const httpServer = createServer(app);

  return httpServer;
}
