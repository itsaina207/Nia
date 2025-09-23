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
      
      const result = await hederaService.mintToken(tokenId, parseInt(amount));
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
      
      const result = await hederaService.burnToken(tokenId, parseInt(amount));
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

  const httpServer = createServer(app);

  return httpServer;
}
